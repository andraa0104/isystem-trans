import { _ as escape_html, p as attr, s as ensure_array_like, t as attr_class, u as spread_props } from "./server.js";
import { t as auth } from "./auth.svelte.js";
import { n as Icon } from "./sparkles.js";
import { t as Search } from "./search.js";
// node_modules/@lucide/svelte/dist/icons/download.svelte
var __iconData$2 = {
	"name": "download",
	"size": 24,
	"node": [
		["path", { "d": "M12 15V3" }],
		["path", { "d": "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" }],
		["path", { "d": "m7 10 5 5 5-5" }]
	]
};
__iconData$2.node;
function Download($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$2 }]));
}
// node_modules/@lucide/svelte/dist/icons/inbox.svelte
var __iconData$1 = {
	"name": "inbox",
	"size": 24,
	"node": [["polyline", { "points": "22 12 16 12 14 15 10 15 8 12 2 12" }], ["path", { "d": "M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11" }]]
};
__iconData$1.node;
function Inbox($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$1 }]));
}
// node_modules/@lucide/svelte/dist/icons/plus.svelte
var __iconData = {
	"name": "plus",
	"size": 24,
	"node": [["path", { "d": "M5 12h14" }], ["path", { "d": "M12 5v14" }]]
};
__iconData.node;
function Plus($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData }]));
}
// src/lib/components/ui/ModulePage.svelte
function ModulePage($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { menuCode, title, description, icon: Icon, columns, actionLabel = "Tambah Data", filters = [], emptyText = "Belum ada data.", toolbar, extra } = $$props;
		let activeFilter = "Semua";
		let query = "";
		$$renderer.push(`<div class="space-y-5"><div class="flex flex-wrap items-start justify-between gap-4"><div class="flex items-start gap-4"><div class="flex size-11 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300">`);
		if (Icon) {
			$$renderer.push("<!--[-->");
			Icon($$renderer, { class: "size-5" });
			$$renderer.push("<!--]-->");
		} else {
			$$renderer.push("<!--[!-->");
			$$renderer.push("<!--]-->");
		}
		$$renderer.push(`</div> <div><h2 class="text-xl font-semibold text-slate-900 dark:text-slate-100">${escape_html(title)}</h2> <p class="text-sm text-slate-500 dark:text-slate-400">${escape_html(description)}</p></div></div> <div class="flex items-center gap-2">`);
		toolbar?.($$renderer);
		$$renderer.push(`<!----> <button class="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">`);
		Download($$renderer, { class: "size-4" });
		$$renderer.push(`<!----> Ekspor</button> `);
		if (auth.can(menuCode, "create")) {
			$$renderer.push(`<!--[0--><button class="flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-brand-600/30 hover:bg-brand-700">`);
			Plus($$renderer, { class: "size-4" });
			$$renderer.push(`<!----> ${escape_html(actionLabel)}</button>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></div> `);
		extra?.($$renderer);
		$$renderer.push(`<!----> <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"><div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 p-4"><div class="flex flex-wrap gap-1.5"><!--[-->`);
		const each_array = ensure_array_like(["Semua", ...filters]);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let f = each_array[$$index];
			$$renderer.push(`<button${attr_class(`rounded-lg px-3 py-1.5 text-xs font-medium transition ${activeFilter === f ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`)}>${escape_html(f)}</button>`);
		}
		$$renderer.push(`<!--]--></div> <div class="relative">`);
		Search($$renderer, { class: "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" });
		$$renderer.push(`<!----> <input${attr("value", query)} placeholder="Cari..." class="w-60 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 py-2 pr-3 pl-9 text-sm focus:border-brand-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"/></div></div> <div class="overflow-x-auto"><table class="w-full text-left text-sm"><thead class="bg-slate-50 dark:bg-slate-800/60 text-xs tracking-wide text-slate-500 dark:text-slate-400 uppercase"><tr><!--[-->`);
		const each_array_1 = ensure_array_like(columns);
		for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
			let col = each_array_1[$$index_1];
			$$renderer.push(`<th class="px-4 py-3 font-semibold whitespace-nowrap">${escape_html(col)}</th>`);
		}
		$$renderer.push(`<!--]--></tr></thead><tbody><tr><td${attr("colspan", columns.length)} class="px-4 py-16"><div class="flex flex-col items-center text-center"><div class="mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">`);
		Inbox($$renderer, { class: "size-6" });
		$$renderer.push(`<!----></div> <p class="text-sm font-medium text-slate-700 dark:text-slate-200">${escape_html(emptyText)}</p> <p class="mt-1 text-xs text-slate-400">Data akan tampil setelah modul terhubung ke API.</p></div></td></tr></tbody></table></div> <div class="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 px-4 py-3 text-xs text-slate-500 dark:text-slate-400"><span>0 data</span> <span>Halaman 1 dari 1</span></div></div></div>`);
	});
}
export { ModulePage as t };

//# sourceMappingURL=ModulePage.js.map