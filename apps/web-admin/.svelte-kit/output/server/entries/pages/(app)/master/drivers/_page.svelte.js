import "../../../../../chunks/server.js";
import { t as ModulePage } from "../../../../../chunks/ModulePage.js";
import { s as Users } from "../../../../../chunks/auth.svelte.js";
// src/routes/(app)/master/drivers/+page.svelte
function _page($$renderer) {
	ModulePage($$renderer, {
		menuCode: "master_drivers",
		title: "Master Driver & Crew",
		description: "Data Driver dan Asisten Driver.",
		icon: Users,
		actionLabel: "Tambah Crew",
		filters: ["DRIVER", "ASISTEN_DRIVER"],
		columns: [
			"NIK",
			"Nama",
			"Posisi",
			"Gaji Pokok",
			"No. HP",
			"Status",
			"Aksi"
		],
		emptyText: "Belum ada data crew."
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map