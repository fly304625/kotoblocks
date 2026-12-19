// Backup: every Kotoblocks save on this device goes into one file, and can come back from it.
// Nothing is sent anywhere: the file is made and read inside the browser.
const PREFIX = 'kotoblocks.';
const KEY_OK = /^kotoblocks\.[a-z0-9.]+$/i;
const MAX_BYTES = 30 * 1024 * 1024;

export function makeBackup() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIX) && KEY_OK.test(k)) data[k] = localStorage.getItem(k);
  }
  return { app: 'kotoblocks', v: 1, date: new Date().toISOString(), data };
}

export function backupName() {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return `kotoblocks-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

export async function saveBackupFile(preferShare) {
  const blob = new Blob([JSON.stringify(makeBackup())], { type: 'application/json' });
  const name = backupName();
  if (preferShare && navigator.canShare) {
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'downloaded';
}

// returns the checked entries, or throws 'bad'
export async function readBackupFile(file) {
  if (!file || file.size > MAX_BYTES) throw new Error('bad');
  let obj;
  try { obj = JSON.parse(await file.text()); } catch (e) { throw new Error('bad'); }
  if (!obj || obj.app !== 'kotoblocks' || typeof obj.data !== 'object' || !obj.data) throw new Error('bad');
  const out = {};
  for (const [k, v] of Object.entries(obj.data)) {
    if (!KEY_OK.test(k) || typeof v !== 'string') continue;
    try { JSON.parse(v); } catch (e) { continue; }
    out[k] = v;
  }
  if (!Object.keys(out).length) throw new Error('bad');
  return { entries: out, date: typeof obj.date === 'string' ? obj.date.slice(0, 10) : '' };
}

export function applyBackup(entries) {
  const old = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PREFIX)) old.push(k); }
  for (const k of old) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
}
