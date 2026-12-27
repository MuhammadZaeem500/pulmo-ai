/**
 * Inline script for the document <head>. It runs before first paint and applies the saved
 * theme to <html>, so a refresh never flashes the wrong theme.
 *
 * It mirrors `ThemeProvider`: the storage key is `pulmoai-theme-<portal>:<identity>`,
 * the default is "system" (the OS preference), and the classes match `applyThemeToDom`.
 * If you change either side, change both.
 */
export const THEME_STORAGE_PREFIX = "pulmoai-theme-";

export const THEME_BOOTSTRAP_SCRIPT = `(function () {
  try {
    var segment = (location.pathname.split('/')[1]) || '';
    var portal = (segment === 'patient' || segment === 'doctor' || segment === 'admin') ? segment : 'public';
    var identity = 'guest';
    var raw = localStorage.getItem('user');
    var parsed = null;
    try { parsed = raw ? JSON.parse(raw) : null; } catch (e) { parsed = null; }
    var id = parsed && (parsed.uid || parsed.id);
    if (id) {
      identity = (parsed.role ? String(parsed.role).toLowerCase() : 'user') + '-' + id;
    } else {
      identity = localStorage.getItem('firebaseUid') || 'guest';
    }
    var theme = localStorage.getItem('${THEME_STORAGE_PREFIX}' + portal + ':' + identity) || 'system';
    var dark = theme === 'dark' || theme === 'Blue Dark' ||
      (theme === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(dark ? 'dark' : 'light');
    root.setAttribute('data-theme', (theme === 'Teal' || theme === 'teal') ? 'teal' : (dark ? 'dark' : 'light'));
  } catch (e) {
    // Storage can be blocked. The default light theme then applies.
  }
})();`;
