import { _ as escape_html, d as stringify, p as attr, s as ensure_array_like } from "../../../../../chunks/server.js";
import { t as ModulePage } from "../../../../../chunks/ModulePage.js";
import { r as MENUS, u as Shield_check } from "../../../../../chunks/auth.svelte.js";
// src/routes/(app)/settings/users/+page.svelte
function _page($$renderer) {
	const actions = [
		"View",
		"Create",
		"Edit",
		"Delete",
		"Approve"
	];
	{
		function extra($$renderer) {
			$$renderer.push(`<div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"><div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 px-5 py-4"><div><h3 class="font-semibold text-slate-900 dark:text-slate-100">Matriks Izin Menu</h3> <p class="text-xs text-slate-500 dark:text-slate-400">Atur hak akses per user: View, Create, Edit, Delete, Approve</p></div> <span class="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400">User: (pilih user)</span></div> <div class="overflow-x-auto"><table class="w-full text-sm"><thead class="bg-slate-50 dark:bg-slate-800/60 text-xs tracking-wide text-slate-500 dark:text-slate-400 uppercase"><tr><th class="px-5 py-3 text-left font-semibold">Menu</th><!--[-->`);
			const each_array = ensure_array_like(actions);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let a = each_array[$$index];
				$$renderer.push(`<th class="px-4 py-3 text-center font-semibold">${escape_html(a)}</th>`);
			}
			$$renderer.push(`<!--]--></tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800"><!--[-->`);
			const each_array_1 = ensure_array_like(MENUS);
			for (let $$index_2 = 0, $$length = each_array_1.length; $$index_2 < $$length; $$index_2++) {
				let m = each_array_1[$$index_2];
				$$renderer.push(`<tr class="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"><td class="px-5 py-2.5"><div class="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">`);
				if (m.icon) {
					$$renderer.push("<!--[-->");
					m.icon($$renderer, { class: "size-4 text-slate-400" });
					$$renderer.push("<!--]-->");
				} else {
					$$renderer.push("<!--[!-->");
					$$renderer.push("<!--]-->");
				}
				$$renderer.push(` ${escape_html(m.name)}</div></td><!--[-->`);
				const each_array_2 = ensure_array_like(actions);
				for (let $$index_1 = 0, $$length = each_array_2.length; $$index_1 < $$length; $$index_1++) {
					let a = each_array_2[$$index_1];
					$$renderer.push(`<td class="px-4 py-2.5 text-center"><input type="checkbox" disabled="" class="size-4 rounded border-slate-300 accent-brand-600"${attr("aria-label", `${stringify(m.name)} ${stringify(a)}`)}/></td>`);
				}
				$$renderer.push(`<!--]--></tr>`);
			}
			$$renderer.push(`<!--]--></tbody></table></div></div>`);
		}
		ModulePage($$renderer, {
			menuCode: "user_management",
			title: "Manajemen User",
			description: "Kelola akun, reset password, status aktif, dan matriks izin menu.",
			icon: Shield_check,
			actionLabel: "Tambah User",
			filters: [
				"SUPER_ADMIN",
				"ADMIN_OPS",
				"ACCOUNTING",
				"MANAGER",
				"DRIVER"
			],
			columns: [
				"Nama",
				"Username",
				"Role",
				"Driver Terhubung",
				"Login Terakhir",
				"Status",
				"Aksi"
			],
			emptyText: "Belum ada user.",
			extra,
			$$slots: { extra: true }
		});
	}
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map