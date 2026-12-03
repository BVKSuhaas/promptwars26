import React, { useEffect, useId, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { ArrowRight, Check, ChevronRight, Eye, EyeOff, LoaderCircle, LogOut, ShieldCheck, Sparkles } from 'lucide-react';
import { ACCOUNT_AVATARS, AccountApiError, accountApi, confirmAccountSession, type AccountUser } from './account-api';
import { BackgroundTrigger } from '../background/Background';
export type { AccountUser } from './account-api';

export interface AccountActions {
  updateUser: (user: AccountUser) => void;
  logout: () => Promise<void>;
}

export interface AccountAvatarProps {
  avatar?: string;
  /** Alias for avatar when selecting a named illustration. */
  name?: string;
  size?: number;
  className?: string;
}

/** Local, decorative vectors. The adjacent username supplies the accessible identity. */
export function AccountAvatar({ avatar, name, size = 44, className = '' }: AccountAvatarProps) {
  const selected = avatar ?? name ?? 'orbit';
  const symbol = ACCOUNT_AVATARS.includes(selected as typeof ACCOUNT_AVATARS[number]) ? selected : 'orbit';
  return <span className={`ca-avatar ca-avatar--${symbol} ${className}`} style={{ '--avatar-size': `${size}px` } as CSSProperties} aria-hidden="true">
    <svg viewBox="0 0 80 80" fill="none">
      <circle cx="40" cy="40" r="37" fill="#171719" />
      {symbol === 'orbit' && <><circle cx="40" cy="40" r="16" fill="#C6A76B" /><ellipse cx="40" cy="40" rx="32" ry="12" transform="rotate(-35 40 40)" stroke="#F5F1E8" strokeWidth="2" /><circle cx="65" cy="22" r="4" fill="#F5F1E8" /><circle cx="25" cy="61" r="2" fill="#C6A76B" /></>}
      {symbol === 'comet' && <><path d="M12 56 55 15M18 64 63 20M25 67 68 26" stroke="#C6A76B" strokeWidth="2" strokeLinecap="round" /><circle cx="52" cy="30" r="15" fill="#C6A76B" /><circle cx="57" cy="26" r="6" fill="#F5F1E8" /><path d="m19 17 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#F5F1E8" /></>}
      {symbol === 'eclipse' && <><circle cx="40" cy="40" r="23" stroke="#C6A76B" strokeWidth="2" /><circle cx="40" cy="40" r="19" fill="#C6A76B" /><circle cx="48" cy="33" r="18" fill="#171719" /><path d="M40 8v6M40 66v6M8 40h6M66 40h6M17 17l4 4M59 59l4 4" stroke="#F5F1E8" strokeWidth="1.5" /></>}
      {symbol === 'prism' && <><path d="M40 10 67 56 40 70 13 56Z" fill="#C6A76B" fillOpacity=".18" stroke="#C6A76B" strokeWidth="2" /><path d="M40 10v60L13 56l27-14 27 14M40 42 23 26M40 42l17-16" stroke="#F5F1E8" strokeWidth="1.5" /><path d="m40 10 27 46-27-14Z" fill="#C6A76B" fillOpacity=".55" /></>}
      {symbol === 'peak' && <><circle cx="57" cy="22" r="8" fill="#C6A76B" /><path d="m8 62 24-38 15 24 9-14 17 28Z" fill="#C6A76B" fillOpacity=".25" stroke="#C6A76B" strokeWidth="2" strokeLinejoin="round" /><path d="m23 38 9-14 9 14-9-4ZM47 48l9-14 8 13-8-3Z" fill="#F5F1E8" /><path d="M13 68h54" stroke="#F5F1E8" strokeWidth="1.5" /></>}
      {symbol === 'tide' && <><circle cx="40" cy="25" r="12" fill="#C6A76B" /><path d="M9 44c10-12 20 12 31 0s21 12 31 0M9 54c10-12 20 12 31 0s21 12 31 0M14 64c8-10 17 10 26 0s18 10 26 0" stroke="#F5F1E8" strokeWidth="2" strokeLinecap="round" /><path d="M9 39c10-12 20 12 31 0s21 12 31 0" stroke="#C6A76B" strokeWidth="2" /></>}
    </svg>
  </span>;
}

function Astrolabe() {
  return <div className="ca-astrolabe" aria-hidden="true"><svg viewBox="0 0 560 560" fill="none">
    <defs><radialGradient id="ca-planet"><stop stopColor="#F5F1E8" /><stop offset=".28" stopColor="#C6A76B" /><stop offset="1" stopColor="#171719" /></radialGradient><linearGradient id="ca-orbit" x1="20" y1="20" x2="500" y2="500" gradientUnits="userSpaceOnUse"><stop stopColor="#C6A76B" stopOpacity=".1" /><stop offset=".45" stopColor="#C6A76B" /><stop offset="1" stopColor="#F5F1E8" stopOpacity=".15" /></linearGradient></defs>
    <circle cx="280" cy="280" r="238" stroke="#C6A76B" strokeOpacity=".13" /><circle cx="280" cy="280" r="207" stroke="#C6A76B" strokeOpacity=".3" strokeDasharray="1 12" /><circle cx="280" cy="280" r="154" stroke="#C6A76B" strokeOpacity=".22" />
    <path d="M280 25v510M25 280h510M100 100l360 360M100 460l360-360" stroke="#C6A76B" strokeOpacity=".12" />
    <ellipse cx="280" cy="280" rx="240" ry="84" transform="rotate(-36 280 280)" stroke="url(#ca-orbit)" strokeWidth="1.2" /><ellipse cx="280" cy="280" rx="196" ry="92" transform="rotate(49 280 280)" stroke="url(#ca-orbit)" />
    <path d="m151 167 131-65 135 111-47 145-125 99-94-93Z" stroke="#C6A76B" strokeOpacity=".3" /><path d="m151 167 219 191M282 102l-37 355M417 213 151 364" stroke="#C6A76B" strokeOpacity=".14" />
    <circle cx="280" cy="280" r="49" fill="url(#ca-planet)" /><circle cx="280" cy="280" r="63" stroke="#C6A76B" strokeOpacity=".25" />
    {[ [151,167], [282,102], [417,213], [370,358], [245,457], [151,364] ].map(([cx,cy], index) => <g key={index}><circle cx={cx} cy={cy} r="8" stroke="#C6A76B" strokeOpacity=".25" /><circle cx={cx} cy={cy} r="2.5" fill="#F5F1E8" /></g>)}
    <circle cx="464" cy="139" r="9" fill="#C6A76B" /><path d="m95 302 4 9 9 4-9 4-4 9-4-9-9-4 9-4Z" fill="#F5F1E8" />
    <text x="286" y="49" fill="#C6A76B" fontSize="9" letterSpacing="3">N</text><text x="508" y="273" fill="#C6A76B" fontSize="9" letterSpacing="3">E</text>
  </svg><span className="ca-art-caption">YOUR POTENTIAL. A NEW ORBIT.</span></div>;
}

function Progression() {
  return <ol className="ca-progress" aria-label="Your journey">
    <li aria-current="step"><span>01</span> Account</li><ChevronRight size={12} aria-hidden="true" />
    <li><span>02</span> Career setup</li><ChevronRight size={12} aria-hidden="true" />
    <li><span>03</span> Workspace</li>
  </ol>;
}

function AccountShell({ children }: { children: ReactNode }) {
  return <main className="ca-entry"><header className="ca-entry-header"><a className="ca-brand" href="/" aria-label="CareerOS home"><span className="ca-brand-mark"><Sparkles size={20} /></span>Career<span>OS</span></a><span className="ca-header-note">A more intentional future.</span><BackgroundTrigger /></header>
    <div className="ca-entry-grid"><section className="ca-editorial" aria-labelledby="ca-editorial-heading"><div className="ca-eyebrow"><span /> THE NEXT CHAPTER IS YOURS</div><h1 id="ca-editorial-heading">Ambition, meet<br /><em>direction.</em></h1><p>A little clarity. A plan that feels like you.<br />A workspace for who you’re becoming.</p><Astrolabe /><footer><span>BUILT AROUND YOU</span><span>NOT A STRAIGHT LINE. YOUR OWN PATH.</span></footer></section>
      <section className="ca-auth-side" aria-label="Your account"><Progression /><div className="ca-auth-content">{children}</div><p className="ca-private-note"><ShieldCheck size={14} aria-hidden="true" /> Your personal workspace. Securely saved.</p></section>
    </div></main>;
}

function errorMessage(error: unknown) {
  return error instanceof AccountApiError ? error.message : error instanceof Error && /not synced|before continuing|before signing out/.test(error.message) ? error.message : 'Something went wrong. Please try again.';
}

type FieldErrors = Partial<Record<'email' | 'username' | 'password', string>>;
export function AuthForm({ onAuthenticated }: { onAuthenticated: (user: AccountUser) => void }) {
  const id = useId();
  const [mode, setMode] = useState<'register' | 'login'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [pendingOwner, setPendingOwner] = useState<string>();
  const [cookieProblem, setCookieProblem] = useState(false);
  const registration = mode === 'register';
  function changeMode(next: typeof mode) {
    setMode(next); setError(''); setErrors({}); setPassword(''); setVisible(false);
    setPendingOwner(undefined); setCookieProblem(false);
  }
  function showError(caught: unknown) {
    setError(errorMessage(caught));
    if (caught instanceof AccountApiError && caught.pendingOwner) {
      setPendingOwner(caught.pendingOwner); setCookieProblem(caught.kind === 'cookie');
      setPassword(''); setVisible(false);
    }
  }
  async function checkSession() {
    if (busy || !pendingOwner) return;
    setBusy(true); setError('');
    try { onAuthenticated(await confirmAccountSession(pendingOwner)); }
    catch (caught) { showError(caught); }
    finally { setBusy(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || pendingOwner) return;
    const nextErrors: FieldErrors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (registration && !/^[a-zA-Z0-9_-]{3,32}$/.test(username.trim())) nextErrors.username = 'Use 3–32 letters, numbers, underscores or hyphens.';
    if (!password) nextErrors.password = 'Enter your password.';
    else if (registration && password.length < 8) nextErrors.password = 'Use at least 8 characters.';
    setErrors(nextErrors); setError('');
    if (Object.keys(nextErrors).length) {
      const first = Object.keys(nextErrors)[0];
      document.getElementById(`${id}-${first}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const user = registration
        ? await accountApi.register({ email: email.trim(), username: username.trim(), password })
        : await accountApi.login({ email: email.trim(), password });
      setPassword(''); setVisible(false); onAuthenticated(user);
    } catch (caught) { showError(caught); }
    finally { setBusy(false); }
  }
  return <><div className="ca-auth-heading"><span className="ca-eyebrow">YOUR NEXT CHAPTER</span><h2>{registration ? <>Start with <em>you.</em></> : <>Welcome <em>back.</em></>}</h2><p>{registration ? 'Create your account. Make room for what’s next.' : 'Your plans, progress and possibilities are waiting.'}</p></div>
    <div className="ca-glass-tabs" role="group" aria-label="Account access"><button type="button" aria-pressed={!registration} disabled={busy} onClick={() => changeMode('login')}>Sign in</button><button type="button" aria-pressed={registration} disabled={busy} onClick={() => changeMode('register')}>Create account</button></div>
    <form className="ca-form" onSubmit={submit} noValidate aria-busy={busy}>
      {registration && <div className="ca-field"><label htmlFor={`${id}-username`}>Username</label><input id={`${id}-username`} name="username" autoComplete="username" placeholder="e.g. maya_rao" value={username} onChange={event => setUsername(event.target.value)} disabled={busy} maxLength={32} required aria-invalid={!!errors.username} aria-describedby={errors.username ? `${id}-username-error` : undefined} />{errors.username && <span className="ca-field-error" id={`${id}-username-error`}>{errors.username}</span>}</div>}
      <div className="ca-field"><label htmlFor={`${id}-email`}>Email address</label><input id={`${id}-email`} name="email" maxLength={254} type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={event => setEmail(event.target.value)} disabled={busy} required aria-invalid={!!errors.email} aria-describedby={errors.email ? `${id}-email-error` : undefined} />{errors.email && <span className="ca-field-error" id={`${id}-email-error`}>{errors.email}</span>}</div>
      <div className="ca-field"><label htmlFor={`${id}-password`}>Password</label><div className="ca-password"><input id={`${id}-password`} name="password" maxLength={128} type={visible ? 'text' : 'password'} autoComplete={registration ? 'new-password' : 'current-password'} placeholder={registration ? 'At least 8 characters' : 'Enter your password'} value={password} onChange={event => setPassword(event.target.value)} disabled={busy} required minLength={registration ? 8 : undefined} aria-invalid={!!errors.password} aria-describedby={errors.password ? `${id}-password-error` : registration ? `${id}-password-hint` : undefined} /><button type="button" className="ca-password-toggle" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible(!visible)} disabled={busy}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>{errors.password ? <span className="ca-field-error" id={`${id}-password-error`}>{errors.password}</span> : registration && <span className="ca-field-hint" id={`${id}-password-hint`}>A strong password keeps your next chapter yours.</span>}</div>
      {error && <p className="ca-error" role="alert">{error}</p>}
      {pendingOwner && <div className="ca-session-recovery"><p>Your details were accepted. Check the session without submitting them again.</p>{cookieProblem && <a href="/" target="_blank" rel="noopener noreferrer">Open CareerOS in a new tab<ArrowRight size={14} /></a>}<button type="button" className="ca-primary" disabled={busy} onClick={() => void checkSession()}>{busy ? 'Checking session…' : 'Check session again'}<ArrowRight size={18} /></button></div>}
      {!pendingOwner && <button type="submit" className="ca-primary" disabled={busy}>{busy ? <><LoaderCircle className="ca-spinner" size={18} />{registration ? 'Creating your account…' : 'Signing in…'}</> : <>{registration ? 'Create my account' : 'Sign in'}<ArrowRight size={18} /></>}</button>}
    </form><p className="ca-auth-switch">{registration ? 'Already have an account?' : 'New to CareerOS?'} <button type="button" disabled={busy} onClick={() => changeMode(registration ? 'login' : 'register')}>{registration ? 'Sign in' : 'Create an account'} <ArrowRight size={13} /></button></p><div className="ca-auth-footnote"><span />One account. Your whole career journey.</div></>;
}

export function AccountGate({ children }: { children: (user: AccountUser, actions: AccountActions) => ReactNode }) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setChecking(true); setSessionError('');
    accountApi.session().then(({ user: sessionUser }) => { if (current) setUser(sessionUser); })
      .catch(error => { if (current) setSessionError(errorMessage(error)); })
      .finally(() => { if (current) setChecking(false); });
    return () => { current = false; };
  }, [attempt]);
  useEffect(()=>{if(!user)return;let live=true;const verify=()=>{if(document.visibilityState!=='visible')return;void accountApi.session().then(({user:actual})=>{if(live && actual?.id!==user.id)setUser(null);}).catch(()=>{});};window.addEventListener('focus',verify);document.addEventListener('visibilitychange',verify);return()=>{live=false;window.removeEventListener('focus',verify);document.removeEventListener('visibilitychange',verify);};},[user?.id]);
  async function logout() {
    await accountApi.logout(user?.id);
    setUser(null);
  }
  if (user) return <>{children(user, { updateUser: setUser, logout })}</>;
  return <AccountShell>{checking ? <div className="ca-session-state" role="status"><LoaderCircle size={26} className="ca-spinner" /><h2>Finding your orbit.</h2><p>Checking your account securely…</p></div> : sessionError ? <div className="ca-session-state"><h2>Let’s reconnect.</h2><p className="ca-error" role="alert">{sessionError}</p><button type="button" className="ca-primary" onClick={() => setAttempt(value => value + 1)}>Try again<ArrowRight size={18} /></button></div> : <AuthForm onAuthenticated={setUser} />}</AccountShell>;
}

export interface AccountProfileProps {
  user: AccountUser;
  onUpdate: (user: AccountUser) => void;
  onLogout: () => Promise<void>;
}

export function AccountProfile({ user, onUpdate, onLogout }: AccountProfileProps) {
  const id = useId();
  const [tab, setTab] = useState<'profile' | 'account'>('profile');
  const [username, setUsername] = useState(user.username);
  const [avatar, setAvatar] = useState(user.avatar);
  const [busy, setBusy] = useState<'save' | 'logout' | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => { setUsername(user.username); setAvatar(user.avatar); setSaved(false); setError(''); }, [user.id, user.username, user.avatar]);
  const changed = username.trim() !== user.username || avatar !== user.avatar;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    setError(''); setSaved(false);
    if (!/^[a-zA-Z0-9_-]{3,32}$/.test(username.trim())) { setError('Use 3–32 letters, numbers, underscores or hyphens.'); document.getElementById(`${id}-name`)?.focus(); return; }
    setBusy('save');
    try { const updated = await accountApi.updateProfile({ username: username.trim(), avatar },user.id); onUpdate(updated); setSaved(true); }
    catch (caught) { setError(errorMessage(caught)); }
    finally { setBusy(null); }
  }
  async function logout() {
    if (busy) return;
    setBusy('logout'); setError('');
    try { await onLogout(); } catch (caught) { setError(errorMessage(caught)); } finally { setBusy(null); }
  }
  return <section className="ca-profile" aria-labelledby={`${id}-heading`}><header className="ca-profile-header"><span className="ca-eyebrow">YOUR PERSONAL SPACE</span><h2 id={`${id}-heading`}>Make it <em>yours.</em></h2><p>Your identity, at the centre of your journey.</p></header>
    <div className="ca-profile-identity"><AccountAvatar avatar={avatar} size={72} /><div><strong>{username.trim() || user.username}</strong><span>{user.email}</span></div><span className="ca-profile-badge"><ShieldCheck size={13} /> Account</span></div>
    <div className="ca-glass-tabs" role="tablist" aria-label="Account settings"><button id={`${id}-profile-tab`} type="button" role="tab" aria-selected={tab === 'profile'} aria-controls={`${id}-profile-panel`} tabIndex={tab === 'profile' ? 0 : -1} disabled={!!busy} onClick={() => setTab('profile')} onKeyDown={event => { if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); setTab('account'); document.getElementById(`${id}-account-tab`)?.focus(); } }}>Profile & avatar</button><button id={`${id}-account-tab`} type="button" role="tab" aria-selected={tab === 'account'} aria-controls={`${id}-account-panel`} tabIndex={tab === 'account' ? 0 : -1} disabled={!!busy} onClick={() => setTab('account')} onKeyDown={event => { if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); setTab('profile'); document.getElementById(`${id}-profile-tab`)?.focus(); } }}>Account</button></div>
    <div id={`${id}-profile-panel`} role="tabpanel" aria-labelledby={`${id}-profile-tab`} hidden={tab !== 'profile'}><form className="ca-form" onSubmit={save} noValidate aria-busy={busy === 'save'}><div className="ca-field"><label htmlFor={`${id}-name`}>Username</label><input id={`${id}-name`} value={username} onChange={event => { setUsername(event.target.value); setSaved(false); }} autoComplete="username" maxLength={32} required disabled={!!busy} /></div><fieldset className="ca-avatar-fieldset" disabled={!!busy}><legend>Choose your avatar</legend><p>Six little worlds. Pick the one that feels like you.</p><div className="ca-avatar-options">{ACCOUNT_AVATARS.map(option => <label key={option} className={`ca-avatar-option ${avatar === option ? 'is-selected' : ''}`}><input type="radio" name={`${id}-avatar`} value={option} checked={avatar === option} onChange={() => { setAvatar(option); setSaved(false); }} /><AccountAvatar avatar={option} size={60} /><span>{option}</span>{avatar === option && <Check size={12} className="ca-avatar-check" aria-hidden="true" />}</label>)}</div></fieldset><button className="ca-primary" type="submit" disabled={!!busy || !changed}>{busy === 'save' ? <><LoaderCircle size={17} className="ca-spinner" />Saving changes…</> : <>Save changes<Check size={17} /></>}</button></form></div>
    <div id={`${id}-account-panel`} role="tabpanel" aria-labelledby={`${id}-account-tab`} hidden={tab !== 'account'}><div className="ca-account-details"><span className="ca-eyebrow">SIGNED IN AS</span><strong>{user.email}</strong><p>Username: {user.username}<br/>Password: set · never displayed</p><p>Your career workspace is linked to this account. Sign out when you’re using a shared device.</p></div><button className="ca-logout" type="button" onClick={logout} disabled={!!busy}>{busy === 'logout' ? <LoaderCircle size={17} className="ca-spinner" /> : <LogOut size={17} />}{busy === 'logout' ? 'Signing out…' : 'Sign out of CareerOS'}</button></div>
    {error && <p className="ca-error" role="alert">{error}</p>}{saved && !error && <p className="ca-save-status" role="status"><Check size={15} />Your profile is up to date.</p>}
  </section>;
}
