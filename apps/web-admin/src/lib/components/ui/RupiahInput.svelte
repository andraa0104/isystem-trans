<script lang="ts">
  let {
    id = '',
    value = $bindable(0),
    placeholder = '0',
    ariaLabel = 'Nominal rupiah',
    compact = false,
    disabled = false
  }: {
    id?: string;
    value: number;
    placeholder?: string;
    ariaLabel?: string;
    compact?: boolean;
    disabled?: boolean;
  } = $props();

  const display = $derived(
    value > 0 ? new Intl.NumberFormat('id-ID').format(Math.round(value)) : ''
  );

  function handleInput(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '');
    const numeric = digits ? parseInt(digits, 10) : 0;
    value = numeric;
    input.value = numeric > 0 ? new Intl.NumberFormat('id-ID').format(numeric) : '';
  }
</script>

<div class="relative">
  <span
    class="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[11px] font-bold text-slate-400"
  >
    Rp
  </span>
  <input
    {id}
    type="text"
    inputmode="numeric"
    {placeholder}
    {disabled}
    aria-label={ariaLabel}
    value={display}
    oninput={handleInput}
    class="w-full rounded-lg border border-slate-200 bg-white pr-2.5 pl-8 text-right font-semibold tabular-nums text-slate-900 focus:border-brand-400 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white
      {compact ? 'py-1.5 text-xs' : 'py-2 text-sm'}"
  />
</div>
