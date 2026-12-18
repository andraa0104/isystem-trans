import "../../../../chunks/server.js";
import { t as ModulePage } from "../../../../chunks/ModulePage.js";
import { a as Wrench } from "../../../../chunks/auth.svelte.js";
// src/routes/(app)/services/+page.svelte
function _page($$renderer) {
	ModulePage($$renderer, {
		menuCode: "service_history",
		title: "Riwayat Service",
		description: "Riwayat perawatan & perbaikan kendaraan.",
		icon: Wrench,
		actionLabel: "Catat Service",
		columns: [
			"Tanggal",
			"Kendaraan",
			"Odometer",
			"Deskripsi",
			"Bengkel",
			"No. Invoice",
			"Biaya",
			"Invoice"
		],
		emptyText: "Belum ada riwayat service."
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map