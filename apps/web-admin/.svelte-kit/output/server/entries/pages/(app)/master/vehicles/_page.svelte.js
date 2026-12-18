import "../../../../../chunks/server.js";
import { t as ModulePage } from "../../../../../chunks/ModulePage.js";
import { c as Truck } from "../../../../../chunks/auth.svelte.js";
// src/routes/(app)/master/vehicles/+page.svelte
function _page($$renderer) {
	ModulePage($$renderer, {
		menuCode: "master_vehicles",
		title: "Master Kendaraan",
		description: "Data armada beserta odometer dan stok BBM berantai.",
		icon: Truck,
		actionLabel: "Tambah Kendaraan",
		filters: ["Aktif", "Nonaktif"],
		columns: [
			"Kode",
			"Plat Nomor",
			"Jenis",
			"Tahun",
			"KM Terakhir",
			"Stok BBM (L)",
			"Harga Rata-rata",
			"Status",
			"Aksi"
		],
		emptyText: "Belum ada data kendaraan."
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map