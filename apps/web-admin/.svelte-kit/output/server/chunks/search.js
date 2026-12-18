import { u as spread_props } from "./server.js";
import { n as Icon } from "./sparkles.js";
// node_modules/@lucide/svelte/dist/icons/search.svelte
var __iconData = {
	"name": "search",
	"size": 24,
	"node": [["path", { "d": "m21 21-4.34-4.34" }], ["circle", {
		"cx": "11",
		"cy": "11",
		"r": "8"
	}]]
};
__iconData.node;
function Search($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData }]));
}
export { Search as t };

//# sourceMappingURL=search.js.map