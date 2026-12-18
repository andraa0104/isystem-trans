import "../../../../chunks/server.js";
import { t as ModulePage } from "../../../../chunks/ModulePage.js";
import { m as Calculator } from "../../../../chunks/auth.svelte.js";
// src/routes/(app)/settlements/+page.svelte
function _page($$renderer) {
	ModulePage($$renderer, {
		menuCode: "form_dinas",
		title: "Form Dinas & Settlement",
		description: "Pertanggungjawaban uang muka: Transportasi, Hotel, Makan, Lain-lain, Uang Saku.",
		icon: Calculator,
		actionLabel: "Buka Form Dinas",
		filters: [
			"ARRIVED",
			"VERIFIED_ACCOUNTING",
			"CLOSED"
		],
		columns: [
			"No. SPJ",
			"Tujuan",
			"Uang Muka",
			"Transportasi",
			"Hotel",
			"Makan",
			"Lain-lain",
			"Uang Saku",
			"Sisa Lebih/Kurang",
			"Status"
		],
		emptyText: "Belum ada SPJ yang perlu di-settlement."
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map