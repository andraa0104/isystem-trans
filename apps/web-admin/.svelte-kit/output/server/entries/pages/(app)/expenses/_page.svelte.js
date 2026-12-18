import "../../../../chunks/server.js";
import { t as ModulePage } from "../../../../chunks/ModulePage.js";
import { d as Receipt } from "../../../../chunks/auth.svelte.js";
// src/routes/(app)/expenses/+page.svelte
function _page($$renderer) {
	ModulePage($$renderer, {
		menuCode: "trip_expenses",
		title: "Biaya Perjalanan",
		description: "e-Toll, penyeberangan, tambal ban, cuci truk, bongkar muat, dan biaya lain.",
		icon: Receipt,
		actionLabel: "Tambah Biaya",
		filters: [
			"TRANSPORTASI",
			"HOTEL",
			"MAKAN",
			"LAIN_LAIN",
			"UANG_SAKU"
		],
		columns: [
			"Tanggal",
			"No. SPJ",
			"Kelompok",
			"Keterangan",
			"No. Nota",
			"Jumlah",
			"Foto Nota",
			"Aksi"
		],
		emptyText: "Belum ada biaya perjalanan."
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map