<script lang="ts">
  let {
    id = '',
    value = $bindable('00:00')
  }: {
    id?: string;
    value: string;
  } = $props();

  const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

  const hour = $derived.by(() => {
    const h = (value || '00:00').split(':')[0] ?? '00';
    return HOURS.includes(h) ? h : '00';
  });

  const minute = $derived.by(() => {
    const m = (value || '00:00').split(':')[1] ?? '00';
    return MINUTES.includes(m) ? m : '00';
  });

  function setHour(e: Event) {
    const nextH = (e.currentTarget as HTMLSelectElement).value;
    value = `${nextH}:${minute}`;
  }

  function setMinute(e: Event) {
    const nextM = (e.currentTarget as HTMLSelectElement).value;
    value = `${hour}:${nextM}`;
  }
</script>

<div
  class="flex w-full items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
>
  <select
    {id}
    aria-label="Jam (00-23)"
    value={hour}
    onchange={setHour}
    class="w-full cursor-pointer rounded-lg bg-transparent px-1.5 py-0.5 text-center font-semibold tabular-nums text-slate-900 focus:bg-white focus:outline-none dark:text-white dark:focus:bg-slate-900"
  >
    {#each HOURS as h (h)}
      <option value={h}>{h}</option>
    {/each}
  </select>
  <span class="font-bold text-slate-400">:</span>
  <select
    aria-label="Menit (00-59)"
    value={minute}
    onchange={setMinute}
    class="w-full cursor-pointer rounded-lg bg-transparent px-1.5 py-0.5 text-center font-semibold tabular-nums text-slate-900 focus:bg-white focus:outline-none dark:text-white dark:focus:bg-slate-900"
  >
    {#each MINUTES as m (m)}
      <option value={m}>{m}</option>
    {/each}
  </select>
</div>
