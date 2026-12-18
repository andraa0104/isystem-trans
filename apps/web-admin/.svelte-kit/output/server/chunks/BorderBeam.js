import { d as stringify, n as attr_style } from "./server.js";
// src/lib/components/ui/BorderBeam.svelte
function BorderBeam($$renderer, $$props) {
	let { size = 120, duration = 6, from = "#59a1ff", to = "#8b5cf6", borderWidth = 1.5 } = $$props;
	$$renderer.push(`<div class="pointer-events-none absolute inset-0 rounded-[inherit] border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]"${attr_style(`border-width: ${stringify(borderWidth)}px; border-style: solid;`)}><div class="animate-beam absolute aspect-square"${attr_style(`width: ${stringify(size)}px; offset-path: rect(0 auto auto 0 round ${stringify(size)}px); animation-duration: ${stringify(duration)}s; background: linear-gradient(to left, ${stringify(from)}, ${stringify(to)}, transparent);`)}></div></div>`);
}
export { BorderBeam as t };

//# sourceMappingURL=BorderBeam.js.map