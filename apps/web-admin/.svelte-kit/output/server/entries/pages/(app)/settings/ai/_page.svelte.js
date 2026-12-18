import { _ as escape_html, p as attr, s as ensure_array_like, t as attr_class, u as spread_props } from "../../../../../chunks/server.js";
import { n as Icon, t as Sparkles } from "../../../../../chunks/sparkles.js";
import { t as Eye } from "../../../../../chunks/eye.js";
// node_modules/@lucide/svelte/dist/icons/flask-conical.svelte
var __iconData$2 = {
	"name": "flask-conical",
	"size": 24,
	"node": [
		["path", { "d": "M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2" }],
		["path", { "d": "M6.453 15h11.094" }],
		["path", { "d": "M8.5 2h7" }]
	]
};
__iconData$2.node;
function Flask_conical($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$2 }]));
}
// node_modules/@lucide/svelte/dist/icons/key-round.svelte
var __iconData$1 = {
	"name": "key-round",
	"size": 24,
	"node": [["path", { "d": "M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z" }], ["circle", {
		"cx": "16.5",
		"cy": "7.5",
		"r": ".5",
		"fill": "currentColor"
	}]]
};
__iconData$1.node;
function Key_round($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$1 }]));
}
// node_modules/@lucide/svelte/dist/icons/save.svelte
var __iconData = {
	"name": "save",
	"size": 24,
	"node": [
		["path", { "d": "M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" }],
		["path", { "d": "M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7" }],
		["path", { "d": "M7 3v4a1 1 0 0 0 1 1h7" }]
	]
};
__iconData.node;
function Save($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData }]));
}
// src/routes/(app)/settings/ai/+page.svelte
function _page($$renderer) {
	let apiKey = "";
	let model = "gemini-2.5-flash";
	let ocrEnabled = true;
	let threshold = .75;
	const models = [
		"gemini-2.5-flash",
		"gemini-2.5-pro",
		"gemini-2.0-flash"
	];
	$$renderer.push(`<div class="mx-auto max-w-3xl space-y-5"><div class="flex items-start gap-4"><div class="flex size-11 items-center justify-center rounded-2xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300">`);
	Sparkles($$renderer, { class: "size-5" });
	$$renderer.push(`<!----></div> <div><h2 class="text-xl font-semibold text-slate-900 dark:text-slate-100">Gemini Vision AI</h2> <p class="text-sm text-slate-500 dark:text-slate-400">Konfigurasi OCR odometer untuk aplikasi driver.</p></div></div> <div class="space-y-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6"><div><label for="apikey" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Gemini API Key</label> <div class="relative">`);
	Key_round($$renderer, { class: "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" });
	$$renderer.push(`<!----> <input id="apikey"${attr("type", "password")}${attr("value", apiKey)} placeholder="AIza..." class="w-full rounded-xl border border-slate-200 dark:border-slate-800 py-2.5 pr-11 pl-10 text-sm focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 focus:outline-none"/> <button type="button" class="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label="Tampilkan key">`);
	$$renderer.push("<!--[-1-->");
	Eye($$renderer, { class: "size-4" });
	$$renderer.push(`<!--]--></button></div> <p class="mt-1.5 text-xs text-slate-400">Disimpan terenkripsi (AES-256-GCM) di server. Kosongkan jika tidak ingin mengubah.</p></div> <div><label for="model" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Model Vision Aktif</label> `);
	$$renderer.select({
		id: "model",
		value: model,
		class: "w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none"
	}, ($$renderer) => {
		$$renderer.push(`<!--[-->`);
		const each_array = ensure_array_like(models);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let m = each_array[$$index];
			$$renderer.option({ value: m }, ($$renderer) => {
				$$renderer.push(`${escape_html(m)}`);
			});
		}
		$$renderer.push(`<!--]-->`);
	});
	$$renderer.push(` <p class="mt-1.5 text-xs text-slate-400">Daftar akan dimuat langsung dari <code>models.list()</code> setelah API key tersimpan.</p></div> <div class="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4"><div><p class="text-sm font-medium text-slate-800 dark:text-slate-100">Aktifkan OCR Odometer</p> <p class="text-xs text-slate-500 dark:text-slate-400">Jika nonaktif, driver mengisi KM secara manual.</p></div> <button role="switch"${attr("aria-checked", ocrEnabled)} aria-label="Aktifkan OCR"${attr_class(`relative h-6 w-11 rounded-full transition bg-brand-600`)}><span${attr_class(`absolute top-0.5 left-0.5 size-5 rounded-full bg-white dark:bg-slate-900 shadow transition translate-x-5`)}></span></button></div> <div><div class="mb-1.5 flex items-center justify-between"><label for="thr" class="text-sm font-medium text-slate-700 dark:text-slate-200">Batas Minimum Confidence</label> <span class="rounded-md bg-brand-50 dark:bg-brand-500/15 px-2 py-0.5 text-sm font-semibold text-brand-700 dark:text-brand-300">${escape_html(threshold.toFixed(2))}</span></div> <input id="thr" type="range" min="0" max="1" step="0.05"${attr("value", threshold)} class="w-full accent-brand-600"/> <p class="mt-1 text-xs text-slate-400">Hasil di bawah angka ini ditandai amber (perlu verifikasi manual).</p></div> <div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 dark:border-slate-800 pt-5"><button class="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">`);
	Flask_conical($$renderer, { class: "size-4" });
	$$renderer.push(`<!----> Test Model Ready</button> <button class="flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">`);
	Save($$renderer, { class: "size-4" });
	$$renderer.push(`<!----> Simpan Pengaturan</button></div></div></div>`);
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map