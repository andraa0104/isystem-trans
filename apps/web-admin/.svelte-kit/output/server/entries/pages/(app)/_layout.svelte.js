import { _ as escape_html, a as derived, i as bind_props, p as attr, s as ensure_array_like, t as attr_class, u as spread_props } from "../../../chunks/server.js";
import { n as goto } from "../../../chunks/navigation.js";
import { t as page } from "../../../chunks/state.js";
import { c as Truck, i as ROLE_LABEL, n as GROUP_ORDER, r as MENUS, t as auth } from "../../../chunks/auth.svelte.js";
import { n as Icon } from "../../../chunks/sparkles.js";
import { t as ThemeToggle } from "../../../chunks/ThemeToggle.js";
import { t as Search } from "../../../chunks/search.js";
// node_modules/@lucide/svelte/dist/icons/bell.svelte
var __iconData$6 = {
	"name": "bell",
	"size": 24,
	"node": [["path", { "d": "M10.268 21a2 2 0 0 0 3.464 0" }], ["path", { "d": "M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" }]]
};
__iconData$6.node;
function Bell($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$6 }]));
}
// node_modules/@lucide/svelte/dist/icons/loader-circle.svelte
var __iconData$5 = {
	"name": "loader-circle",
	"size": 24,
	"node": [["path", { "d": "M21 12a9 9 0 1 1-6.219-8.56" }]],
	"aliases": ["loader-2"]
};
__iconData$5.node;
function Loader_circle($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$5 }]));
}
// node_modules/@lucide/svelte/dist/icons/log-out.svelte
var __iconData$4 = {
	"name": "log-out",
	"size": 24,
	"node": [
		["path", { "d": "m16 17 5-5-5-5" }],
		["path", { "d": "M21 12H9" }],
		["path", { "d": "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" }]
	]
};
__iconData$4.node;
function Log_out($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$4 }]));
}
// node_modules/@lucide/svelte/dist/icons/menu.svelte
var __iconData$3 = {
	"name": "menu",
	"size": 24,
	"node": [
		["path", { "d": "M4 5h16" }],
		["path", { "d": "M4 12h16" }],
		["path", { "d": "M4 19h16" }]
	]
};
__iconData$3.node;
function Menu($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$3 }]));
}
// node_modules/@lucide/svelte/dist/icons/panel-left-close.svelte
var __iconData$2 = {
	"name": "panel-left-close",
	"size": 24,
	"node": [
		["rect", {
			"width": "18",
			"height": "18",
			"x": "3",
			"y": "3",
			"rx": "2"
		}],
		["path", { "d": "M9 3v18" }],
		["path", { "d": "m16 15-3-3 3-3" }]
	],
	"aliases": ["sidebar-close"]
};
__iconData$2.node;
function Panel_left_close($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$2 }]));
}
// node_modules/@lucide/svelte/dist/icons/panel-left-open.svelte
var __iconData$1 = {
	"name": "panel-left-open",
	"size": 24,
	"node": [
		["rect", {
			"width": "18",
			"height": "18",
			"x": "3",
			"y": "3",
			"rx": "2"
		}],
		["path", { "d": "M9 3v18" }],
		["path", { "d": "m14 9 3 3-3 3" }]
	],
	"aliases": ["sidebar-open"]
};
__iconData$1.node;
function Panel_left_open($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$1 }]));
}
// node_modules/@lucide/svelte/dist/icons/shield-exclamation-point.svelte
var __iconData = {
	"name": "shield-exclamation-point",
	"size": 24,
	"node": [
		["path", { "d": "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" }],
		["path", { "d": "M12 8v4" }],
		["path", { "d": "M12 16h.01" }]
	],
	"aliases": ["shield-alert"]
};
__iconData.node;
function Shield_exclamation_point($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData }]));
}
// src/lib/components/layout/Sidebar.svelte
function Sidebar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { collapsed = false, mobileOpen = false, onlogout } = $$props;
		const groups = derived(() => GROUP_ORDER.map((g) => ({
			name: g,
			items: MENUS.filter((m) => m.group === g && auth.can(m.code, "view"))
		})).filter((g) => g.items.length > 0));
		const isActive = (route) => page.url.pathname === route || page.url.pathname.startsWith(route + "/");
		const initials = derived(() => (auth.user?.name ?? "?").split(" ").slice(0, 2).map((s) => s[0]).join("").toUpperCase());
		if (mobileOpen) $$renderer.push(`<!--[0--><button class="no-print fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm lg:hidden" aria-label="Tutup menu"></button>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <aside${attr_class(`no-print fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-800 bg-slate-950 text-slate-300 transition-all duration-300 ${collapsed ? "lg:w-[76px]" : "lg:w-64"} w-64 ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`)}><div class="flex h-16 shrink-0 items-center gap-3 border-b border-slate-800 px-4"><div class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-600">`);
		Truck($$renderer, { class: "size-5 text-white" });
		$$renderer.push(`<!----></div> `);
		if (!collapsed) $$renderer.push(`<!--[0--><div class="min-w-0 leading-tight"><p class="truncate text-sm font-semibold text-white">isystem trans</p> <p class="truncate text-[11px] text-slate-500">PT. Semesta Jaya Transport</p></div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div> <nav class="flex-1 space-y-5 overflow-y-auto px-3 py-4"><!--[-->`);
		const each_array = ensure_array_like(groups());
		for (let $$index_1 = 0, $$length = each_array.length; $$index_1 < $$length; $$index_1++) {
			let group = each_array[$$index_1];
			$$renderer.push(`<div>`);
			if (!collapsed) $$renderer.push(`<!--[0--><p class="mb-1.5 px-3 text-[10px] font-semibold tracking-widest text-slate-600 uppercase">${escape_html(group.name)}</p>`);
			else $$renderer.push(`<!--[-1--><div class="mx-3 mb-2 hidden border-t border-slate-800 first:hidden lg:block"></div>`);
			$$renderer.push(`<!--]--> <ul class="space-y-0.5"><!--[-->`);
			const each_array_1 = ensure_array_like(group.items);
			for (let $$index = 0, $$length = each_array_1.length; $$index < $$length; $$index++) {
				let item = each_array_1[$$index];
				const active = isActive(item.route);
				$$renderer.push(`<li><a${attr("href", item.route)}${attr("title", collapsed ? item.name : void 0)}${attr_class(`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${active ? "bg-brand-600/15 text-white" : "hover:bg-slate-900 hover:text-white"} ${collapsed ? "lg:justify-center" : ""}`)}>`);
				if (active) $$renderer.push(`<!--[0--><span class="absolute top-1/2 left-0 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand-400"></span>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> `);
				if (item.icon) {
					$$renderer.push("<!--[-->");
					item.icon($$renderer, { class: `size-[18px] shrink-0 ${active ? "text-brand-300" : "text-slate-500 group-hover:text-slate-300"}` });
					$$renderer.push("<!--]-->");
				} else {
					$$renderer.push("<!--[!-->");
					$$renderer.push("<!--]-->");
				}
				$$renderer.push(` `);
				if (!collapsed) $$renderer.push(`<!--[0--><span class="truncate">${escape_html(item.name)}</span>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></a></li>`);
			}
			$$renderer.push(`<!--]--></ul></div>`);
		}
		$$renderer.push(`<!--]--></nav> <div class="shrink-0 border-t border-slate-800 p-3"><div${attr_class(`flex items-center gap-3 rounded-xl p-2 ${collapsed ? "lg:justify-center" : ""}`)}><div class="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold text-slate-200">${escape_html(initials())}</div> `);
		if (!collapsed) {
			$$renderer.push(`<!--[0--><div class="min-w-0 flex-1 leading-tight"><p class="truncate text-sm font-medium text-white">${escape_html(auth.user?.name)}</p> <p class="truncate text-[11px] text-slate-500">${escape_html(auth.user ? ROLE_LABEL[auth.user.role] : "")}</p></div> <button class="rounded-lg p-2 text-slate-500 hover:bg-slate-800 hover:text-red-400" title="Keluar" aria-label="Keluar">`);
			Log_out($$renderer, { class: "size-4" });
			$$renderer.push(`<!----></button>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div> `);
		if (collapsed) {
			$$renderer.push(`<!--[0--><button class="mt-1 hidden w-full justify-center rounded-lg p-2 text-slate-500 hover:bg-slate-800 hover:text-red-400 lg:flex" title="Keluar" aria-label="Keluar">`);
			Log_out($$renderer, { class: "size-4" });
			$$renderer.push(`<!----></button>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></aside>`);
		bind_props($$props, {
			collapsed,
			mobileOpen
		});
	});
}
// src/lib/components/layout/Topbar.svelte
function Topbar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { collapsed = false, onmenu, ontoggle } = $$props;
		const current = derived(() => MENUS.find((m) => page.url.pathname === m.route || page.url.pathname.startsWith(m.route + "/")));
		const today = (/* @__PURE__ */ new Date()).toLocaleDateString("id-ID", {
			weekday: "long",
			day: "numeric",
			month: "long",
			year: "numeric"
		});
		$$renderer.push(`<header class="no-print sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 px-4 backdrop-blur-md sm:px-6"><button class="rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden" aria-label="Buka menu">`);
		Menu($$renderer, { class: "size-5" });
		$$renderer.push(`<!----></button> <button class="hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:flex"${attr("title", collapsed ? "Perluas sidebar" : "Ciutkan sidebar")}${attr("aria-label", collapsed ? "Perluas sidebar" : "Ciutkan sidebar")}>`);
		if (collapsed) {
			$$renderer.push("<!--[0-->");
			Panel_left_open($$renderer, { class: "size-5" });
		} else {
			$$renderer.push("<!--[-1-->");
			Panel_left_close($$renderer, { class: "size-5" });
		}
		$$renderer.push(`<!--]--></button> <div class="min-w-0"><h1 class="truncate text-base font-semibold text-slate-900 dark:text-slate-100">${escape_html(current()?.name ?? "isystem trans")}</h1> <p class="hidden text-xs text-slate-500 dark:text-slate-400 sm:block">${escape_html(today)}</p></div> <div class="ml-auto flex items-center gap-2"><div class="relative hidden md:block">`);
		Search($$renderer, { class: "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" });
		$$renderer.push(`<!----> <input type="search" placeholder="Cari SPJ, plat, driver..." class="w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 py-2 pr-3 pl-9 text-sm focus:border-brand-400 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-brand-500/20 focus:outline-none"/></div> `);
		ThemeToggle($$renderer, { class: "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800" });
		$$renderer.push(`<!----> <button class="relative rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800" aria-label="Notifikasi">`);
		Bell($$renderer, { class: "size-5" });
		$$renderer.push(`<!----> <span class="absolute top-2 right-2.5 size-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-slate-900"></span></button></div></header>`);
	});
}
// src/routes/(app)/+layout.svelte
function _layout($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { children } = $$props;
		let collapsed = false;
		let mobileOpen = false;
		const currentMenu = derived(() => MENUS.find((m) => page.url.pathname === m.route || page.url.pathname.startsWith(m.route + "/")));
		const allowed = derived(() => !currentMenu() || auth.can(currentMenu().code, "view"));
		function logout() {
			auth.logout();
			goto("/login", { replaceState: true });
		}
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (!auth.ready || !auth.isAuthenticated) {
				$$renderer.push(`<!--[0--><div class="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-800/60 text-slate-400">`);
				Loader_circle($$renderer, { class: "size-6 animate-spin" });
				$$renderer.push(`<!----></div>`);
			} else {
				$$renderer.push("<!--[-1-->");
				Sidebar($$renderer, {
					onlogout: logout,
					get collapsed() {
						return collapsed;
					},
					set collapsed($$value) {
						collapsed = $$value;
						$$settled = false;
					},
					get mobileOpen() {
						return mobileOpen;
					},
					set mobileOpen($$value) {
						mobileOpen = $$value;
						$$settled = false;
					}
				});
				$$renderer.push(`<!----> <div${attr_class(`min-h-screen transition-all duration-300 ${collapsed ? "lg:pl-[76px]" : "lg:pl-64"}`)}>`);
				Topbar($$renderer, {
					collapsed,
					onmenu: () => mobileOpen = true,
					ontoggle: () => collapsed = !collapsed
				});
				$$renderer.push(`<!----> <main class="p-4 sm:p-6">`);
				if (allowed()) {
					$$renderer.push("<!--[0-->");
					children($$renderer);
					$$renderer.push(`<!---->`);
				} else {
					$$renderer.push(`<!--[-1--><div class="mx-auto mt-24 max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">`);
					Shield_exclamation_point($$renderer, { class: "mx-auto mb-4 size-10 text-amber-500" });
					$$renderer.push(`<!----> <h2 class="text-lg font-semibold text-slate-900 dark:text-slate-100">Akses ditolak</h2> <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Anda tidak memiliki izin untuk membuka menu ini. Hubungi Super Admin.</p></div>`);
				}
				$$renderer.push(`<!--]--></main></div>`);
			}
			$$renderer.push(`<!--]-->`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
	});
}
export { _layout as default };

//# sourceMappingURL=_layout.svelte.js.map