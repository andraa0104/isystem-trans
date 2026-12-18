export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'isystem_theme';

class ThemeStore {
  current = $state<Theme>('light');

  /** Dipanggil sekali di klien; class awal sudah diset oleh skrip inline di app.html */
  init() {
    this.current = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  }

  set(theme: Theme) {
    this.current = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* abaikan */
    }
  }

  toggle() {
    this.set(this.current === 'dark' ? 'light' : 'dark');
  }
}

export const theme = new ThemeStore();
