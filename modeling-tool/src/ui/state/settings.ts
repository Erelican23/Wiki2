/** Einstellungen, Farbschema, Claude-Status. */
import { backendStatus, getSettings, ping, putSettings, type AppSettings } from '../api';
import { desktop } from '../platform';
import { get, set } from './store';
import { resetSlicerCache } from './exporting';

// ---------- Einstellungen, CLI ----------
export const refreshCli = (fresh = false) => backendStatus(fresh).then((cli) => set({ cli }));
/** Billige Prüfung bei Fensterfokus: Dienst erreichbar? Nur wenn sich etwas geändert hat, den CLI-Status neu holen. */
export async function checkLive() {
  const ok = await ping();
  if (!ok) { set({ cli: null }); return; }
  if (get().cli === null || get().cli === undefined) void refreshCli();
}
export const setOnline = (online: boolean) => set({ online });
export const refreshRecent = () => { desktop?.recent().then((recent) => set({ recent })); };
export const systemDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
export function applyTheme(st: AppSettings = get().settings) {
  const dark = st.theme === 'dunkel' ? true : st.theme === 'hell' ? false : !!systemDark();
  set({ dark });
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
export async function loadSettings() {
  try { const s = await getSettings(); set({ settings: s.settings }); applyTheme(s.settings); } catch { applyTheme({}); }
}
export async function saveSettings(st: AppSettings) {
  const saved = await putSettings(st); set({ settings: saved }); applyTheme(saved); resetSlicerCache(); refreshCli();
}
