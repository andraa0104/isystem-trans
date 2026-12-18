<script lang="ts">
  import ModulePage from '#lib/components/ui/ModulePage.svelte';
  import { Fuel } from '@lucide/svelte';
</script>

<ModulePage
  menuCode="fuel_logs"
  title="Log BBM"
  description="Pengisian BBM HOME (sebelum berangkat) dan GO (di perjalanan)."
  icon={Fuel}
  actionLabel="Catat Isi BBM"
  filters={['HOME', 'GO']}
  columns={['Tanggal', 'No. SPJ', 'Kendaraan', 'Driver', 'Jenis BBM', 'Liter', 'Harga/Liter', 'Total', 'Kategori', 'Struk']}
  emptyText="Belum ada catatan pengisian BBM."
/>
