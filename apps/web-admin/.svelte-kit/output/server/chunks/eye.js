import { u as spread_props } from "./server.js";
import { n as Icon } from "./sparkles.js";
// node_modules/@lucide/svelte/dist/icons/eye.svelte
var __iconData = {
	"name": "eye",
	"size": 24,
	"node": [["path", { "d": "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" }], ["circle", {
		"cx": "12",
		"cy": "12",
		"r": "3"
	}]]
};
__iconData.node;
function Eye($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData }]));
}
export { Eye as t };

//# sourceMappingURL=eye.js.map