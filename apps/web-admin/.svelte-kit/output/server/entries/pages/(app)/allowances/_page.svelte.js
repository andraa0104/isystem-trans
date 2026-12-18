import "../../../../chunks/server.js";
import { t as ModulePage } from "../../../../chunks/ModulePage.js";
import { o as Wallet } from "../../../../chunks/auth.svelte.js";
// src/routes/(app)/allowances/+page.svelte
function _page($$renderer) {
	ModulePage($$renderer, {
		menuCode: "allowance_calc",
		title: "Uang Dinas",
		description: "Uang makan & uang saku per crew berdasarkan hari aktual perjalanan.",
		icon: Wallet,
		actionLabel: "Hitung Uang Dinas",
		filters: ["DRIVER", "ASISTEN_DRIVER"],
		columns: [
			"No. SPJ",
			"Nama Crew",
			"Posisi",
			"Hari Data",
			"Hari Aktual",
			"Uang Makan",
			"Uang Saku",
			"Total"
		],
		emptyText: "Belum ada perhitungan uang dinas."
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map