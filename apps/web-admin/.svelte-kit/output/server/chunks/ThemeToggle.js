import { d as stringify, p as attr, t as attr_class, u as spread_props } from "./server.js";
import { t as theme } from "./theme.svelte.js";
import { n as Icon } from "./sparkles.js";
// node_modules/@lucide/svelte/dist/icons/moon.svelte
var __iconData$1 = {
	"name": "moon",
	"size": 24,
	"node": [["path", { "d": "M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" }]]
};
__iconData$1.node;
function Moon($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$1 }]));
}
// node_modules/@lucide/svelte/dist/icons/sun.svelte
var __iconData = {
	"name": "sun",
	"size": 24,
	"node": [
		["circle", {
			"cx": "12",
			"cy": "12",
			"r": "4"
		}],
		["path", { "d": "M12 2v2" }],
		["path", { "d": "M12 20v2" }],
		["path", { "d": "m4.93 4.93 1.41 1.41" }],
		["path", { "d": "m17.66 17.66 1.41 1.41" }],
		["path", { "d": "M2 12h2" }],
		["path", { "d": "M20 12h2" }],
		["path", { "d": "m6.34 17.66-1.41 1.41" }],
		["path", { "d": "m19.07 4.93-1.41 1.41" }]
	]
};
__iconData.node;
function Sun($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData }]));
}
// src/lib/components/ui/ThemeToggle.svelte
function ThemeToggle($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { class: className = "" } = $$props;
		$$renderer.push(`<button${attr_class(`rounded-xl p-2.5 transition ${stringify(className)}`)}${attr("title", theme.current === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap")}${attr("aria-label", theme.current === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap")}>`);
		if (theme.current === "dark") {
			$$renderer.push("<!--[0-->");
			Sun($$renderer, { class: "size-5" });
		} else {
			$$renderer.push("<!--[-1-->");
			Moon($$renderer, { class: "size-5" });
		}
		$$renderer.push(`<!--]--></button>`);
	});
}
export { ThemeToggle as t };

//# sourceMappingURL=ThemeToggle.js.map