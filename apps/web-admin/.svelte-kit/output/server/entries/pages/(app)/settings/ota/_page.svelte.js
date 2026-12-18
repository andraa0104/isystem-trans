import { _ as escape_html, p as attr, u as spread_props } from "../../../../../chunks/server.js";
import { t as ModulePage } from "../../../../../chunks/ModulePage.js";
import { l as Smartphone } from "../../../../../chunks/auth.svelte.js";
import { n as Icon } from "../../../../../chunks/sparkles.js";
// node_modules/@lucide/svelte/dist/icons/cloud-upload.svelte
var __iconData = {
	"name": "cloud-upload",
	"size": 24,
	"node": [
		["path", { "d": "M12 13v8" }],
		["path", { "d": "M5 16.75A7 7 0 1 1 15.71 9h1.79a4.5 4.5 0 0 1 1.5 8.742" }],
		["path", { "d": "m9 16 3-3 3 3" }]
	],
	"aliases": ["upload-cloud"]
};
__iconData.node;
function Cloud_upload($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData }]));
}
// src/routes/(app)/settings/ota/+page.svelte
function _page($$renderer) {
	let version = "";
	let changelog = "";
	let mandatory = false;
	{
		function extra($$renderer) {
			$$renderer.push(`<div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6"><h3 class="mb-4 font-semibold text-slate-900 dark:text-slate-100">Unggah Rilis Baru</h3> <div class="grid gap-5 md:grid-cols-2"><div class="space-y-4"><div><label for="ver" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Versi (semver)</label> <input id="ver"${attr("value", version)} placeholder="1.0.2" class="w-full rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none"/></div> <div><label for="cl" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Changelog</label> <textarea id="cl" rows="3" class="w-full rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none">`);
			const $$body = escape_html(changelog);
			if ($$body) $$renderer.push(`${$$body}`);
			$$renderer.push(`</textarea></div> <label class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200"><input type="checkbox"${attr("checked", mandatory, true)} class="size-4 rounded accent-brand-600"/> Update wajib (tanpa tombol tutup)</label></div> <label for="zip" class="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-6 text-center hover:border-brand-300 hover:bg-brand-50/40 dark:hover:bg-brand-500/10">`);
			Cloud_upload($$renderer, { class: "mb-2 size-8 text-slate-400" });
			$$renderer.push(`<!----> <p class="text-sm font-medium text-slate-700 dark:text-slate-200">${escape_html("Pilih file dist-{versi}.zip")}</p> <p class="mt-1 text-xs text-slate-400">Hasil zip dari apps/mobile-driver/build</p> <input id="zip" type="file" accept=".zip" class="hidden"/></label></div></div>`);
		}
		ModulePage($$renderer, {
			menuCode: "ota_releases",
			title: "Mobile OTA Update",
			description: "Rilis bundle aplikasi driver (Capacitor) tanpa install ulang APK.",
			icon: Smartphone,
			actionLabel: "Rilis Baru",
			columns: [
				"Versi",
				"Changelog",
				"Wajib",
				"Aktif",
				"Diunggah Oleh",
				"Tanggal",
				"Aksi"
			],
			emptyText: "Belum ada rilis OTA.",
			extra,
			$$slots: { extra: true }
		});
	}
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map