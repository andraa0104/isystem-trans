import "./server.js";
// src/lib/stores/theme.svelte.ts
var STORAGE_KEY = "isystem_theme";
var ThemeStore = class {
	current = "light";
	/** Dipanggil sekali di klien; class awal sudah diset oleh skrip inline di app.html */
	init() {
		this.current = document.documentElement.classList.contains("dark") ? "dark" : "light";
	}
	set(theme) {
		this.current = theme;
		document.documentElement.classList.toggle("dark", theme === "dark");
		try {
			localStorage.setItem(STORAGE_KEY, theme);
		} catch {}
	}
	toggle() {
		this.set(this.current === "dark" ? "light" : "dark");
	}
};
var theme = new ThemeStore();
export { theme as t };

//# sourceMappingURL=theme.svelte.js.map