import "../../../../chunks/server.js";
import { t as ModulePage } from "../../../../chunks/ModulePage.js";
import { f as Fuel } from "../../../../chunks/auth.svelte.js";
// src/routes/(app)/fuel/+page.svelte
function _page($$renderer) {
	ModulePage($$renderer, {
		menuCode: "fuel_logs",
		title: "Log BBM",
		description: "Pengisian BBM HOME (sebelum berangkat) dan GO (di perjalanan).",
		icon: Fuel,
		actionLabel: "Catat Isi BBM",
		filters: ["HOME", "GO"],
		columns: [
			"Tanggal",
			"No. SPJ",
			"Kendaraan",
			"Driver",
			"Jenis BBM",
			"Liter",
			"Harga/Liter",
			"Total",
			"Kategori",
			"Struk"
		],
		emptyText: "Belum ada catatan pengisian BBM."
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map