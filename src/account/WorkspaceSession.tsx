import React, { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ArrowRight, CloudUpload, Loader2, RefreshCw } from 'lucide-react';
import { activateGuestWorkspace, isGuestWorkspace, activateWorkspace, closeWorkspace, flushWorkspace, getWorkspace, importLegacy, legacyAvailable, syncStatus, watchSync } from './storage';

export function GuestWorkspaceSession({ children }: { children: ReactNode }) {
  useState(() => { activateGuestWorkspace(); return true; });
  return <>{children}</>;
}

type Stage = 'loading' | 'error' | 'import' | 'ready';
export function WorkspaceSession({ owner, children, onLogout }: { owner: string; children: ReactNode; onLogout: () => Promise<void> }) {
  const [state, setState] = useState<{ owner: string; stage: Stage }>({ owner, stage: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState('');
  const [working, setWorking] = useState(false);
  const [importFailed, setImportFailed] = useState(false);
  // Do not render the previous owner's children even for the render before effect cleanup.
  const stage = state.owner === owner ? state.stage : 'loading';
  useEffect(() => {
    let live = true;
    const ctl = new AbortController();
    const timeout = setTimeout(() => ctl.abort(), 15000);
    setState({ owner, stage: 'loading' }); setMessage(''); setImportFailed(false);
    void getWorkspace(owner, ctl.signal).then(data => {
      if (!live) return;
      activateWorkspace(owner, data.entries, data.revision);
      setState({ owner, stage: !data.entries['careeros.v1'] && !data.entries['careeros.setup.v1'] && legacyAvailable() ? 'import' : 'ready' });
    }).catch((error: unknown) => {
      if (live) {
        setMessage(ctl.signal.aborted ? 'Opening your workspace timed out. Check your connection and retry.' : error instanceof Error ? error.message : 'Your workspace could not be loaded.');
        setState({ owner, stage: 'error' });
      }
    }).finally(() => clearTimeout(timeout));
    const reconnect = () => { void flushWorkspace().catch(() => {}); };
    const hide = () => { if (document.visibilityState === 'hidden') reconnect(); };
    const warn = (event: BeforeUnloadEvent) => { if (syncStatus() !== 'saved') { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('online', reconnect); document.addEventListener('visibilitychange', hide); window.addEventListener('beforeunload', warn);
    return () => {
      live = false; clearTimeout(timeout); ctl.abort(); closeWorkspace(owner);
      window.removeEventListener('online', reconnect); document.removeEventListener('visibilitychange', hide); window.removeEventListener('beforeunload', warn);
    };
  }, [owner, attempt]);
  async function logout() {
    if (working) return;
    setWorking(true); setMessage('');
    try { await onLogout(); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Sign out could not be confirmed. Please try again.'); }
    finally { setWorking(false); }
  }
  if (stage === 'ready') return <>{children}</>;
  return <main className="workspace-gateway"><section className="glass-panel">
    <img src="/logo.svg" alt="CareerOS" width="44" height="44" /><p className="eyebrow">ACCOUNT WORKSPACE</p>
    {stage === 'import' ? <>
      <h1>Bring your previous work?</h1><p>This browser has an older, unsigned career plan. Import it only if it belongs to you. Starting a new plan leaves the original on this device.</p>
      <button type="button" className="primary-button" disabled={working} onClick={async () => {
        setWorking(true); setMessage('');
        try { await importLegacy(owner); setImportFailed(false); setState({ owner, stage: 'ready' }); }
        catch { setImportFailed(true); setMessage('Import wasn’t confirmed. Retry before continuing. The original plan remains on this device.'); }
        finally { setWorking(false); }
      }}>Import my plan <ArrowRight size={16} /></button>
      <button type="button" className="secondary-button" disabled={working || importFailed} onClick={() => setState({ owner, stage: 'ready' })}>Start a new plan</button>
    </> : stage === 'error' ? <>
      <h1>We couldn’t open your workspace.</h1>
      <button type="button" className="primary-button" disabled={working} onClick={() => setAttempt(n => n + 1)}><RefreshCw size={16} /> Retry</button>
      <button type="button" className="text-button" disabled={working} onClick={() => void logout()}>{working ? 'Signing out…' : 'Return to sign-in'}</button>
    </> : <><h1>Opening your workspace</h1><Loader2 className="spin" aria-label="Loading" /></>}
    {message && <p role="alert">{message}</p>}
  </section></main>;
}
export function SyncIndicator() {
  const status = useSyncExternalStore(watchSync, syncStatus, () => 'saved' as const);
  if (isGuestWorkspace()) return status === 'saved'
    ? <span className="sync-indicator">Saved in this browser · no account</span>
    : <span className="sync-problem" role="status">Browser storage unavailable. Keep this tab open; changes may be lost. <button className="text-button" type="button" onClick={() => void flushWorkspace().catch(() => {})}>Retry save</button></span>;
  if (status === 'saved' || status === 'saving') return <span className="sync-indicator" aria-live="polite"><CloudUpload size={14} />{status === 'saving' ? 'Saving changes…' : 'Saved to your account'}</span>;
  return <span className="sync-problem" role="status">{status === 'offline' ? 'Changes not synced. ' : status === 'conflict' ? 'Another tab saved a newer version. ' : 'Your session changed. '}<button className="text-button" type="button" onClick={() => { if (status === 'offline') void flushWorkspace().catch(() => {}); else if (window.confirm('Reload the saved workspace? Unsynced changes in this tab will be lost.')) location.reload(); }}>{status === 'offline' ? 'Retry save' : 'Reload'}</button></span>;
}
