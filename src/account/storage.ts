// Private workspace entries live in memory while signed in and persist on the server.
// The old anonymous localStorage is accessed only for an explicit, one-time import.
export type Entries = Record<string, string>;
export type SyncState = "saved" | "saving" | "offline" | "conflict" | "expired";
interface Store { owner: string; guest?: boolean; entries: Entries; revision: number; base: Entries; status: SyncState; timer?: ReturnType<typeof setTimeout>; pending?: Promise<void> }
let current: Store | null = null;
const listeners = new Set<() => void>();
const signal = () => listeners.forEach(fn => fn());
const keyOf = (key: string) => key.replace(/^careeros:/, 'careeros.');
const validKey = (key: string) => /^careeros\.(?:v1$|extras\.v2$|setup\.v1$|journey\.v1$|radar\.|identity-studio:|internship-tracker:)/.test(key);
const change = (s: Store, status: SyncState) => { if (current === s && s.status !== status) { s.status = status; signal(); } };
export const syncStatus = (): SyncState => current?.status ?? 'saved';
export const watchSync = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export function activateWorkspace(owner: string, entries: Entries, revision: number) {
  closeWorkspace();
  const safe = Object.fromEntries(Object.entries(entries).filter(([key,value]) => validKey(key) && typeof value === 'string'));
  current = {owner, entries: {...safe}, base: {...safe}, revision, status:'saved'};
}
// Never import legacy/account entries into this dedicated browser workspace.
export const GUEST_STORAGE_KEY = 'careeros.guest.workspace.v1';
export const isGuestWorkspace = () => current?.guest === true;
export function activateGuestWorkspace() {
  if (current?.guest) return;
  closeWorkspace();
  let entries: Entries = {}, status: SyncState = 'saved';
  try {
    const raw = JSON.parse(localStorage.getItem(GUEST_STORAGE_KEY) || '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid browser workspace');
    entries = Object.fromEntries(Object.entries(raw).filter(([key,value]) => validKey(key) && typeof value === 'string')) as Entries;
    // Confirm storage is writable before advertising browser persistence.
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(entries));
  } catch { status = 'offline'; }
  current = {owner:'', guest:true, entries, base:{...entries}, revision:0, status};
}
function saveGuest(s: Store) {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(s.entries));
    s.base = {...s.entries}; change(s, 'saved');
  } catch { change(s, 'offline'); }
}
export function closeWorkspace(owner?:string) {
  if (!current || (owner && current.owner !== owner)) return;
  clearTimeout(current.timer); current = null; signal();
}
const equal = (a:Entries,b:Entries) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => a[k] === b[k]);
function schedule(s:Store) {
  if (s.guest) { saveGuest(s); return; }
  if (s.status === 'conflict' || s.status === 'expired') return;
  change(s,'saving'); clearTimeout(s.timer); s.timer = setTimeout(() => { void flushWorkspace().catch(() => {}); }, 380);
}
export const workspaceStorage = {
  getItem(key:string):string|null { return current?.entries[keyOf(key)] ?? null; },
  setItem(key:string, value:string) { const s=current, k=keyOf(key); if (!s || !validKey(k)) throw new Error('Workspace is not available.'); if (s.entries[k] === value) return; s.entries[k] = value; schedule(s); },
  removeItem(key:string) { const s=current, k=keyOf(key); if (!s || !(k in s.entries)) return; delete s.entries[k]; schedule(s); },
  clear() { if (current) { current.entries = {}; schedule(current); } },
};
export async function getWorkspace(owner:string, signal?:AbortSignal):Promise<{entries:Entries;revision:number}> {
  const r=await fetch('/api/account/workspace',{credentials:'same-origin',cache:'no-store',signal,headers:{'X-Workspace-Owner':owner}});
  if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'Your session changed. Please sign in again.' : 'Your workspace could not be loaded.');
  const data=await r.json(); if (!data.entries || typeof data.entries !== 'object' || Array.isArray(data.entries) || !Number.isSafeInteger(data.revision)) throw new Error('Your workspace could not be loaded.'); return data;
}
export async function flushWorkspace():Promise<void> {
  const s=current; if (!s) return; clearTimeout(s.timer);
  if (s.guest) { saveGuest(s); if (s.status === 'offline') throw new Error('Browser storage is unavailable. Keep this tab open.'); return; }
  if(s.pending) { await s.pending; if(current===s && !equal(s.entries,s.base)) return flushWorkspace(); return; }
  if(s.status==='conflict' || s.status==='expired') throw new Error('Please reload before continuing.');
  if(equal(s.entries,s.base)) { change(s,'saved'); return; }
  s.pending=(async()=>{ const sent={...s.entries}; change(s,'saving');
    try {
      const r=await fetch('/api/account/workspace',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Workspace-Owner':s.owner},body:JSON.stringify({entries:sent,revision:s.revision}),signal:AbortSignal.timeout(12000)});
      if(current!==s) return;
      if(r.status===401||r.status===403) { change(s,'expired'); throw new Error('Your session changed. Reload to sign in.'); }
      if(r.status===409) { change(s,'conflict'); throw new Error('Your workspace changed in another tab. Reload to use that version.'); }
      if(!r.ok) throw new Error('Your recent changes have not synced. Retry before signing out.');
      const {revision}=await r.json(); if(!Number.isSafeInteger(revision)) throw new Error('Save not confirmed.'); s.base=sent;s.revision=revision;
      if(equal(s.entries,s.base)) change(s,'saved'); else schedule(s);
    } catch(error) { if(s.status!=='expired' && s.status!=='conflict') change(s,'offline'); throw error; }
  })();
  try { await s.pending; } finally { s.pending=undefined; }
  if(current===s && !equal(s.entries,s.base)) return flushWorkspace();
}
const CLAIM='career-os-legacy-imported';
export function legacyAvailable():boolean { try { return !localStorage.getItem(CLAIM) && Boolean(JSON.parse(localStorage.getItem('careeros.v1')||'null')?.profile?.name); } catch { return false; } }
export async function importLegacy(owner:string) {
  if(current?.guest || current?.owner!==owner || !legacyAvailable()) throw new Error('No previous workspace is available.');
  const data=JSON.parse(localStorage.getItem('careeros.v1')!); const name=encodeURIComponent(String(data.profile.name).trim().toLowerCase());
  for(const key of Object.keys(localStorage)) {
    const k=keyOf(key); if(!validKey(k) || k==='careeros.setup.v1') continue;
    if(k!=='careeros.v1' && k!=='careeros.extras.v2' && !k.endsWith(':'+name)) continue;
    const value=localStorage.getItem(key); if(value!==null) workspaceStorage.setItem(k,value);
  }
  await flushWorkspace(); if(current?.owner===owner) localStorage.setItem(CLAIM,'yes');
}
export function renameWorkspaceStudent(oldName:string,newName:string) {
  if(!current) return; const before=encodeURIComponent(oldName.trim().toLowerCase()), after=encodeURIComponent(newName.trim().toLowerCase());
  if(before===after || !before) return;
  for(const [k,v] of Object.entries(current.entries)) if((k.startsWith('careeros.radar.')||k.startsWith('careeros.identity-studio:')||k.startsWith('careeros.internship-tracker:')) && k.endsWith(':'+before)) {
    workspaceStorage.setItem(k.slice(0,-before.length)+after,v); workspaceStorage.removeItem(k);
  }
}
