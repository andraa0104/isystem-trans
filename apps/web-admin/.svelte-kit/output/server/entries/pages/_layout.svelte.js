import "../../chunks/server.js";
import "../../chunks/index-server.js";
import "../../chunks/auth.svelte.js";
import "../../chunks/theme.svelte.js";
// src/routes/+layout.svelte
function _layout($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { children } = $$props;
		children($$renderer);
		$$renderer.push(`<!---->`);
	});
}
export { _layout as default };

//# sourceMappingURL=_layout.svelte.js.map