import { _ as escape_html, c as head, d as stringify, n as attr_style, p as attr, s as ensure_array_like, u as spread_props } from "../../../chunks/server.js";
import "../../../chunks/navigation.js";
import { a as Wrench, c as Truck, f as Fuel, m as Calculator, o as Wallet, p as File_text, u as Shield_check } from "../../../chunks/auth.svelte.js";
import { t as BorderBeam } from "../../../chunks/BorderBeam.js";
import { n as Icon } from "../../../chunks/sparkles.js";
import { t as ThemeToggle } from "../../../chunks/ThemeToggle.js";
import { t as Eye } from "../../../chunks/eye.js";
// node_modules/@lucide/svelte/dist/icons/lock.svelte
var __iconData$3 = {
	"name": "lock",
	"size": 24,
	"node": [["rect", {
		"width": "18",
		"height": "11",
		"x": "3",
		"y": "11",
		"rx": "2",
		"ry": "2"
	}], ["path", { "d": "M7 11V7a5 5 0 0 1 10 0v4" }]]
};
__iconData$3.node;
function Lock($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$3 }]));
}
// node_modules/@lucide/svelte/dist/icons/map-pin.svelte
var __iconData$2 = {
	"name": "map-pin",
	"size": 24,
	"node": [["path", { "d": "M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" }], ["circle", {
		"cx": "12",
		"cy": "10",
		"r": "3"
	}]]
};
__iconData$2.node;
function Map_pin($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$2 }]));
}
// node_modules/@lucide/svelte/dist/icons/scan-line.svelte
var __iconData$1 = {
	"name": "scan-line",
	"size": 24,
	"node": [
		["path", { "d": "M3 7V5a2 2 0 0 1 2-2h2" }],
		["path", { "d": "M17 3h2a2 2 0 0 1 2 2v2" }],
		["path", { "d": "M21 17v2a2 2 0 0 1-2 2h-2" }],
		["path", { "d": "M7 21H5a2 2 0 0 1-2-2v-2" }],
		["path", { "d": "M7 12h10" }]
	]
};
__iconData$1.node;
function Scan_line($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$1 }]));
}
// node_modules/@lucide/svelte/dist/icons/user.svelte
var __iconData = {
	"name": "user",
	"size": 24,
	"node": [["path", { "d": "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" }], ["circle", {
		"cx": "12",
		"cy": "7",
		"r": "4"
	}]]
};
__iconData.node;
function User($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData }]));
}
// src/lib/components/ui/Spotlight.svelte
function Spotlight($$renderer, $$props) {
	let { fill = "white" } = $$props;
	$$renderer.push(`<svg class="animate-spotlight pointer-events-none absolute z-[1] h-[169%] w-[138%] opacity-0 lg:w-[84%]" style="top: 0; left: 0;" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3787 2842" fill="none"><g filter="url(#spotlight-filter)"><ellipse cx="1924.71" cy="273.501" rx="1924.71" ry="273.501" transform="matrix(-0.822377 -0.568943 -0.568943 0.822377 3631.88 2291.09)"${attr("fill", fill)} fill-opacity="0.21"></ellipse></g><defs><filter id="spotlight-filter" x="0.860352" y="0.838989" width="3785.16" height="2840.26" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feFlood flood-opacity="0" result="BackgroundImageFix"></feFlood><feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape"></feBlend><feGaussianBlur stdDeviation="151" result="effect1_foregroundBlur"></feGaussianBlur></filter></defs></svg>`);
}
// src/lib/components/ui/TruckScene.svelte
function TruckScene($$renderer) {
	const features = [
		{
			icon: File_text,
			label: "SPJ Digital",
			top: "4%",
			left: "2%",
			delay: 0,
			tone: "text-brand-600 dark:text-brand-300"
		},
		{
			icon: Scan_line,
			label: "OCR Odometer AI",
			top: "10%",
			left: "62%",
			delay: 1.2,
			tone: "text-violet-600 dark:text-violet-300"
		},
		{
			icon: Map_pin,
			label: "Live GPS Tracking",
			top: "34%",
			left: "-2%",
			delay: 2.1,
			tone: "text-emerald-600 dark:text-emerald-300"
		},
		{
			icon: Fuel,
			label: "Log BBM",
			top: "30%",
			left: "78%",
			delay: .6,
			tone: "text-amber-600 dark:text-amber-300"
		},
		{
			icon: Wallet,
			label: "Uang Dinas",
			top: "78%",
			left: "0%",
			delay: 1.8,
			tone: "text-sky-600 dark:text-sky-300"
		},
		{
			icon: Calculator,
			label: "Form Dinas",
			top: "84%",
			left: "40%",
			delay: .9,
			tone: "text-pink-600 dark:text-pink-300"
		},
		{
			icon: Wrench,
			label: "Riwayat Service",
			top: "70%",
			left: "70%",
			delay: 2.6,
			tone: "text-orange-600 dark:text-orange-300"
		},
		{
			icon: Shield_check,
			label: "Hak Akses Dinamis",
			top: "-2%",
			left: "34%",
			delay: 3.2,
			tone: "text-teal-600 dark:text-teal-300"
		}
	];
	$$renderer.push(`<div class="scene relative mx-auto aspect-[5/4] w-full max-w-3xl select-none svelte-1wxjpau"><svg viewBox="0 0 420 240" class="absolute top-1/2 left-1/2 w-[88%] -translate-x-1/2 -translate-y-1/2 svelte-1wxjpau" aria-hidden="true"><defs class="svelte-1wxjpau"><linearGradient id="box" x1="0" y1="0" x2="0" y2="1" class="svelte-1wxjpau"><stop offset="0" stop-color="#3b82f6" class="svelte-1wxjpau"></stop><stop offset="1" stop-color="#1d4ed8" class="svelte-1wxjpau"></stop></linearGradient><linearGradient id="cab" x1="0" y1="0" x2="0" y2="1" class="svelte-1wxjpau"><stop offset="0" stop-color="#8b5cf6" class="svelte-1wxjpau"></stop><stop offset="1" stop-color="#5b21b6" class="svelte-1wxjpau"></stop></linearGradient></defs><rect x="0" y="206" width="420" height="34" fill="#0f172a" class="svelte-1wxjpau"></rect><line x1="0" y1="223" x2="420" y2="223" stroke="#475569" stroke-width="3" stroke-dasharray="26 22" class="road svelte-1wxjpau"></line><g class="smoke-group svelte-1wxjpau"><circle class="puff p1 svelte-1wxjpau" cx="132" cy="44" r="9"></circle><circle class="puff p2 svelte-1wxjpau" cx="132" cy="44" r="9"></circle><circle class="puff p3 svelte-1wxjpau" cx="132" cy="44" r="9"></circle><circle class="puff p4 svelte-1wxjpau" cx="132" cy="44" r="9"></circle><circle class="puff p5 svelte-1wxjpau" cx="132" cy="44" r="9"></circle></g><g class="truck svelte-1wxjpau"><rect x="20" y="52" width="230" height="124" rx="10" fill="url(#box)" class="svelte-1wxjpau"></rect><rect x="20" y="52" width="230" height="14" rx="7" fill="#fff" opacity="0.12" class="svelte-1wxjpau"></rect><text x="135" y="124" text-anchor="middle" font-size="22" font-weight="700" fill="#fff" letter-spacing="2" class="svelte-1wxjpau">SJT</text><text x="135" y="146" text-anchor="middle" font-size="10" fill="#bfdbfe" letter-spacing="3" class="svelte-1wxjpau">TRANSPORT</text><line x1="20" y1="162" x2="250" y2="162" stroke="#fff" stroke-opacity="0.25" class="svelte-1wxjpau"></line><rect x="14" y="174" width="372" height="14" rx="4" fill="#1e293b" class="svelte-1wxjpau"></rect><rect x="127" y="46" width="10" height="32" rx="3" fill="#94a3b8" class="svelte-1wxjpau"></rect><rect x="125" y="42" width="14" height="6" rx="2" fill="#cbd5e1" class="svelte-1wxjpau"></rect><path d="M256 82 h62 q14 0 24 10 l32 34 q6 6 6 16 v32 h-124 z" fill="url(#cab)" class="svelte-1wxjpau"></path><path d="M270 94 h44 q8 0 14 6 l22 24 h-80 z" fill="#bae6fd" opacity="0.9" class="svelte-1wxjpau"></path><path d="M270 94 h20 l-14 30 h-6 z" fill="#fff" opacity="0.25" class="svelte-1wxjpau"></path><rect x="372" y="150" width="14" height="10" rx="3" fill="#fde68a" class="svelte-1wxjpau"></rect><rect x="374" y="168" width="14" height="8" rx="2" fill="#475569" class="svelte-1wxjpau"></rect><circle cx="262" cy="143" r="3" fill="#fff" opacity="0.5" class="svelte-1wxjpau"></circle><!--[-->`);
	const each_array = ensure_array_like([
		78,
		150,
		318
	]);
	for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
		let cx = each_array[$$index];
		$$renderer.push(`<g${attr("transform", `translate(${stringify(cx)} 196)`)} class="svelte-1wxjpau"><circle r="22" fill="#0f172a" class="svelte-1wxjpau"></circle><g class="wheel svelte-1wxjpau"><circle r="13" fill="#64748b" class="svelte-1wxjpau"></circle><circle r="5" fill="#0f172a" class="svelte-1wxjpau"></circle><line x1="-13" y1="0" x2="13" y2="0" stroke="#0f172a" stroke-width="2" class="svelte-1wxjpau"></line><line x1="0" y1="-13" x2="0" y2="13" stroke="#0f172a" stroke-width="2" class="svelte-1wxjpau"></line></g></g>`);
	}
	$$renderer.push(`<!--]--></g></svg> <!--[-->`);
	const each_array_1 = ensure_array_like(features);
	for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
		let f = each_array_1[$$index_1];
		$$renderer.push(`<div class="chip absolute svelte-1wxjpau"${attr_style(`top: ${stringify(f.top)}; left: ${stringify(f.left)}; animation-delay: ${stringify(f.delay)}s;`)}><div class="flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-3.5 py-2 text-xs font-medium text-slate-700 shadow-lg shadow-slate-900/10 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.07] dark:text-slate-200 dark:shadow-black/20 svelte-1wxjpau">`);
		f.icon($$renderer, { class: `size-4 ${stringify(f.tone)}` });
		$$renderer.push(`<!----> <span class="whitespace-nowrap svelte-1wxjpau">${escape_html(f.label)}</span></div></div>`);
	}
	$$renderer.push(`<!--]--></div>`);
}
// src/routes/login/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let username = "";
		let password = "";
		let loading = false;
		head("1x05zx6", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Login — isystem trans</title>`);
			});
		});
		$$renderer.push(`<div class="relative grid min-h-screen w-full overflow-hidden bg-slate-50 [--grid:#e2e8f0] lg:grid-cols-[1.3fr_1fr] dark:bg-slate-950 dark:[--grid:#1e293b]"><div class="pointer-events-none absolute inset-0 opacity-40 [background-image:linear-gradient(to_right,var(--grid)_1px,transparent_1px),linear-gradient(to_bottom,var(--grid)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_80%)]"></div> `);
		Spotlight($$renderer, { fill: "#59a1ff" });
		$$renderer.push(`<!----> `);
		ThemeToggle($$renderer, { class: "absolute top-4 right-4 z-20 border border-slate-200 bg-white/80 text-slate-600 backdrop-blur hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10" });
		$$renderer.push(`<!----> <div class="relative z-10 hidden flex-col justify-center px-12 py-10 text-slate-900 lg:flex dark:text-white xl:px-20"><div class="mb-2 inline-flex w-fit items-center gap-3 rounded-2xl border border-slate-200 bg-white/70 px-4 py-2 backdrop-blur dark:border-white/10 dark:bg-white/5">`);
		Truck($$renderer, { class: "size-5 text-brand-600 dark:text-brand-300" });
		$$renderer.push(`<!----> <span class="text-sm font-medium tracking-wide text-slate-700 dark:text-slate-200">PT. Semesta Jaya Transport</span></div> <h1 class="text-5xl font-bold tracking-tight"><span class="bg-gradient-to-r from-slate-900 via-brand-700 to-violet-600 bg-clip-text dark:from-white dark:via-brand-200 dark:to-violet-300 text-transparent">isystem trans</span></h1> <p class="mt-2 max-w-md text-slate-500 dark:text-slate-400">Fleet, SPJ, Trip Accounting &amp; Real-Time GPS Tracking.</p> <div class="mt-6">`);
		TruckScene($$renderer, {});
		$$renderer.push(`<!----></div></div> <div class="relative z-10 flex items-center justify-center border-slate-200 bg-white/50 px-6 py-10 backdrop-blur-sm lg:border-l dark:border-white/5 dark:bg-slate-950/40"><div class="relative mx-auto w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.06] dark:shadow-2xl">`);
		BorderBeam($$renderer, {
			size: 160,
			duration: 7
		});
		$$renderer.push(`<!----> <div class="mb-8"><div class="mb-4 flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 shadow-lg shadow-brand-600/30">`);
		Truck($$renderer, { class: "size-6 text-white" });
		$$renderer.push(`<!----></div> <h2 class="text-2xl font-semibold text-slate-900 dark:text-white">Selamat datang</h2> <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Masuk ke panel admin isystem trans</p></div> <form class="space-y-5" novalidate="">`);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div><label for="username" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Username</label> <div class="relative">`);
		User($$renderer, { class: "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" });
		$$renderer.push(`<!----> <input id="username" type="text" autocomplete="username"${attr("value", username)} placeholder="Masukkan username" class="w-full rounded-xl border border-slate-300 bg-white py-3 dark:border-white/10 dark:bg-slate-900/60 pr-3 pl-10 text-sm text-slate-900 placeholder:text-slate-400 dark:text-white dark:placeholder:text-slate-600 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/30 focus:outline-none"/></div></div> <div><label for="password" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Password</label> <div class="relative">`);
		Lock($$renderer, { class: "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" });
		$$renderer.push(`<!----> <input id="password"${attr("type", "password")} autocomplete="current-password"${attr("value", password)} placeholder="••••••••" class="w-full rounded-xl border border-slate-300 bg-white py-3 dark:border-white/10 dark:bg-slate-900/60 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 dark:text-white dark:placeholder:text-slate-600 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/30 focus:outline-none"/> <button type="button" class="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"${attr("aria-label", "Tampilkan password")}>`);
		$$renderer.push("<!--[-1-->");
		Eye($$renderer, { class: "size-4" });
		$$renderer.push(`<!--]--></button></div></div> <button type="submit"${attr("disabled", loading, true)} class="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-600/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60">`);
		$$renderer.push(`<!--[-1-->Masuk`);
		$$renderer.push(`<!--]--></button></form></div></div></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map