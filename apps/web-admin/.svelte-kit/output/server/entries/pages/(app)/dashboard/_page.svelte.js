import { _ as escape_html, a as derived, d as stringify, s as ensure_array_like, t as attr_class, u as spread_props } from "../../../../chunks/server.js";
import { c as Truck, f as Fuel, p as File_text, t as auth } from "../../../../chunks/auth.svelte.js";
import { t as BorderBeam } from "../../../../chunks/BorderBeam.js";
import { n as Icon } from "../../../../chunks/sparkles.js";
// node_modules/@lucide/svelte/dist/icons/clipboard-check.svelte
var __iconData$2 = {
	"name": "clipboard-check",
	"size": 24,
	"node": [
		["rect", {
			"width": "8",
			"height": "4",
			"x": "8",
			"y": "2",
			"rx": "1",
			"ry": "1"
		}],
		["path", { "d": "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" }],
		["path", { "d": "m9 14 2 2 4-4" }]
	]
};
__iconData$2.node;
function Clipboard_check($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$2 }]));
}
// node_modules/@lucide/svelte/dist/icons/map.svelte
var __iconData$1 = {
	"name": "map",
	"size": 24,
	"node": [
		["path", { "d": "M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z" }],
		["path", { "d": "M15 5.764v15" }],
		["path", { "d": "M9 3.236v15" }]
	]
};
__iconData$1.node;
function Map($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$1 }]));
}
// node_modules/@lucide/svelte/dist/icons/route.svelte
var __iconData = {
	"name": "route",
	"size": 24,
	"node": [
		["path", { "d": "M9 5h8.5a1 1 0 0 1 0 7h-11a1 1 0 0 0 0 7H15" }],
		["circle", {
			"cx": "18",
			"cy": "19",
			"r": "3"
		}],
		["circle", {
			"cx": "6",
			"cy": "5",
			"r": "3"
		}]
	]
};
__iconData.node;
function Route($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData }]));
}
// src/lib/components/ui/NumberTicker.svelte
function NumberTicker($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { value, prefix = "", suffix = "", decimals = 0, duration = 1400 } = $$props;
		let display = 0;
		const formatted = derived(() => display.toLocaleString("id-ID", {
			minimumFractionDigits: decimals,
			maximumFractionDigits: decimals
		}));
		$$renderer.push(`<span class="tabular-nums">${escape_html(prefix)}${escape_html(formatted())}${escape_html(suffix)}</span>`);
	});
}
// src/routes/(app)/dashboard/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const kpis = [
			{
				label: "Trip Aktif",
				value: 0,
				suffix: "",
				prefix: "",
				icon: Route,
				tone: "from-brand-500 to-brand-700",
				hint: "SPJ berstatus ON_TRIP"
			},
			{
				label: "BBM Bulan Ini",
				value: 0,
				suffix: "",
				prefix: "Rp ",
				icon: Fuel,
				tone: "from-amber-500 to-orange-600",
				hint: "Total pengisian HOME + GO"
			},
			{
				label: "Armada Siap",
				value: 0,
				suffix: " unit",
				prefix: "",
				icon: Truck,
				tone: "from-emerald-500 to-teal-600",
				hint: "Kendaraan aktif tidak sedang trip"
			},
			{
				label: "Menunggu Settlement",
				value: 0,
				suffix: " SPJ",
				prefix: "",
				icon: Clipboard_check,
				tone: "from-violet-500 to-purple-700",
				hint: "ARRIVED / belum CLOSED"
			}
		];
		const hour = (/* @__PURE__ */ new Date()).getHours();
		const greeting = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 19 ? "Selamat sore" : "Selamat malam";
		$$renderer.push(`<div class="space-y-6"><div><h2 class="text-2xl font-semibold text-slate-900 dark:text-slate-100">${escape_html(greeting)}, ${escape_html(auth.user?.name?.split(" ")[0])} 👋</h2> <p class="text-sm text-slate-500 dark:text-slate-400">Ringkasan operasional armada PT. Semesta Jaya Transport.</p></div> <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><!--[-->`);
		const each_array = ensure_array_like(kpis);
		for (let i = 0, $$length = each_array.length; i < $$length; i++) {
			let k = each_array[i];
			$$renderer.push(`<div class="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">`);
			if (i === 0) {
				$$renderer.push("<!--[0-->");
				BorderBeam($$renderer, {
					size: 110,
					duration: 5
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <div class="flex items-start justify-between"><div><p class="text-sm font-medium text-slate-500 dark:text-slate-400">${escape_html(k.label)}</p> <p class="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">`);
			NumberTicker($$renderer, {
				value: k.value,
				prefix: k.prefix,
				suffix: k.suffix
			});
			$$renderer.push(`<!----></p></div> <div${attr_class(`flex size-11 items-center justify-center rounded-xl bg-gradient-to-br ${stringify(k.tone)} text-white shadow-lg`)}>`);
			k.icon($$renderer, { class: "size-5" });
			$$renderer.push(`<!----></div></div> <p class="mt-3 text-xs text-slate-400">${escape_html(k.hint)}</p></div>`);
		}
		$$renderer.push(`<!--]--></div> <div class="grid gap-4 xl:grid-cols-3"><div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 xl:col-span-2"><div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4"><div><h3 class="font-semibold text-slate-900 dark:text-slate-100">Peta Armada Live</h3> <p class="text-xs text-slate-500 dark:text-slate-400">Terhubung ke SSE <code>/tracking/stream</code></p></div> <span class="flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400"><span class="size-1.5 rounded-full bg-slate-400"></span> Menunggu koneksi</span></div> <div class="flex h-80 flex-col items-center justify-center bg-[radial-gradient(circle_at_center,#f1f5f9,transparent_70%)] dark:bg-[radial-gradient(circle_at_center,#1e293b,transparent_70%)] text-center"><div class="mb-3 flex size-14 items-center justify-center rounded-2xl bg-white dark:bg-slate-900 shadow-sm ring-1 ring-slate-200 dark:ring-slate-700">`);
		Map($$renderer, { class: "size-7 text-slate-400" });
		$$renderer.push(`<!----></div> <p class="text-sm font-medium text-slate-700 dark:text-slate-200">Peta Leaflet akan tampil di sini</p> <p class="mt-1 max-w-xs text-xs text-slate-400">Marker armada (DA 8700 JE, DA 8701 JE, ...) diperbarui real-time saat driver ON_TRIP.</p></div></div> <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"><div class="border-b border-slate-100 dark:border-slate-800 px-5 py-4"><h3 class="font-semibold text-slate-900 dark:text-slate-100">Status Armada</h3> <p class="text-xs text-slate-500 dark:text-slate-400">Kendaraan &amp; posisi terakhir</p></div> <div class="divide-y divide-slate-100 dark:divide-slate-800"><!--[-->`);
		const each_array_1 = ensure_array_like([
			["DA 8700 JE", "TRUCK"],
			["DA 8701 JE", "TRUCK"],
			["KT 8234 BK", "PICK UP GRANDMAX"]
		]);
		for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
			let [plat, tipe] = each_array_1[$$index_1];
			$$renderer.push(`<div class="flex items-center gap-3 px-5 py-3.5"><div class="flex size-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">`);
			Truck($$renderer, { class: "size-4" });
			$$renderer.push(`<!----></div> <div class="min-w-0 flex-1"><p class="text-sm font-medium text-slate-800 dark:text-slate-100">${escape_html(plat)}</p> <p class="text-xs text-slate-400">${escape_html(tipe)}</p></div> <span class="rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">Siap</span></div>`);
		}
		$$renderer.push(`<!--]--></div></div></div> <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"><div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4"><h3 class="font-semibold text-slate-900 dark:text-slate-100">SPJ Terbaru</h3> <a href="/spj" class="text-sm font-medium text-brand-600 dark:text-brand-300 hover:text-brand-700">Lihat semua →</a></div> <div class="flex flex-col items-center py-12 text-center"><div class="mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">`);
		File_text($$renderer, { class: "size-6" });
		$$renderer.push(`<!----></div> <p class="text-sm font-medium text-slate-700 dark:text-slate-200">Belum ada SPJ</p> <p class="mt-1 text-xs text-slate-400">SPJ yang diterbitkan akan muncul di sini.</p></div></div></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map