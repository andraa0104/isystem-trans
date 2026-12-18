import "../../../../chunks/server.js";
import { t as ModulePage } from "../../../../chunks/ModulePage.js";
import { p as File_text } from "../../../../chunks/auth.svelte.js";
// src/routes/(app)/spj/+page.svelte
function _page($$renderer) {
	ModulePage($$renderer, {
		menuCode: "spj_list",
		title: "Daftar SPJ",
		description: "Surat Perintah Jalan — penerbitan, perjalanan, kedatangan, dan penutupan.",
		icon: File_text,
		actionLabel: "Terbitkan SPJ",
		filters: [
			"DRAFT",
			"ON_TRIP",
			"ARRIVED",
			"VERIFIED_ACCOUNTING",
			"CLOSED"
		],
		columns: [
			"No. SPJ",
			"Tanggal",
			"Customer",
			"Tujuan",
			"Kendaraan",
			"Driver",
			"KM Berangkat",
			"Uang Muka",
			"Status",
			"Aksi"
		],
		emptyText: "Belum ada SPJ diterbitkan."
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map