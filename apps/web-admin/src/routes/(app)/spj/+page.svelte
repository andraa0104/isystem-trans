<script lang="ts">
  import ModulePage from '#lib/components/ui/ModulePage.svelte';
  import { FileText } from '@lucide/svelte';
</script>

<ModulePage
  menuCode="spj_list"
  title="Daftar SPJ"
  description="Surat Perintah Jalan — penerbitan, perjalanan, kedatangan, dan penutupan."
  icon={FileText}
  actionLabel="Terbitkan SPJ"
  filters={['DRAFT', 'ON_TRIP', 'ARRIVED', 'VERIFIED_ACCOUNTING', 'CLOSED']}
  columns={['No. SPJ', 'Tanggal', 'Customer', 'Tujuan', 'Kendaraan', 'Driver', 'KM Berangkat', 'Uang Muka', 'Status', 'Aksi']}
  emptyText="Belum ada SPJ diterbitkan."
/>
