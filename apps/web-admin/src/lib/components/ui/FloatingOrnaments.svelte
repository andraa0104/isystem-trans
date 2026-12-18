<script lang="ts">
  import { onMount } from 'svelte';
  import { Package, Route, Gauge, Fuel, MapPin, Receipt } from '@lucide/svelte';

  let { count = 28 }: { count?: number } = $props();

  type Kind = 'dot' | 'plus' | 'diamond' | 'ring' | 'icon';
  interface Item {
    kind: Kind;
    icon: number;
    size: number;
    left: number;
    top: number;
    dur: number;
    delay: number;
    rot: number;
    tone: string;
    vars: string;
    opacity: number;
  }

  const icons = [Package, Route, Gauge, Fuel, MapPin, Receipt];
  const tones = [
    'text-brand-500 dark:text-brand-300',
    'text-violet-500 dark:text-violet-300',
    'text-emerald-500 dark:text-emerald-300',
    'text-amber-500 dark:text-amber-300',
    'text-sky-500 dark:text-sky-300',
    'text-slate-400 dark:text-slate-400'
  ];
  const kinds: Kind[] = ['dot', 'dot', 'dot', 'plus', 'plus', 'diamond', 'ring', 'icon'];

  const rnd = (min: number, max: number) => Math.random() * (max - min) + min;
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

  let items = $state<Item[]>([]);

  onMount(() => {
    items = Array.from({ length: count }, () => {
      const kind = pick(kinds);
      const range = kind === 'icon' ? 90 : 130;
      const v = Array.from({ length: 3 }, () => `${rnd(-range, range).toFixed(0)}px,${rnd(-range, range).toFixed(0)}px`);
      return {
        kind,
        icon: Math.floor(Math.random() * icons.length),
        size: kind === 'icon' ? rnd(26, 38) : kind === 'dot' ? rnd(7, 14) : rnd(14, 26),
        left: rnd(1, 99),
        top: rnd(2, 98),
        dur: rnd(9, 22),
        delay: -rnd(0, 22),
        rot: rnd(-180, 180),
        tone: pick(tones),
        opacity: kind === 'icon' ? rnd(0.5, 0.8) : rnd(0.45, 0.9),
        vars: `--p1:${v[0]};--p2:${v[1]};--p3:${v[2]};`
      };
    });
  });
</script>

<div class="pointer-events-none absolute inset-0 z-[1] overflow-hidden" aria-hidden="true">
  {#each items as it}
    {@const Icon = icons[it.icon]}
    <span
      class="orn absolute {it.tone}"
      style="left:{it.left}%;top:{it.top}%;width:{it.size}px;height:{it.size}px;opacity:{it.opacity};animation-duration:{it.dur}s;animation-delay:{it.delay}s;--rot:{it.rot}deg;{it.vars}"
    >
      {#if it.kind === 'dot'}
        <span class="block size-full rounded-full bg-current"></span>
      {:else if it.kind === 'plus'}
        <svg viewBox="0 0 10 10" class="size-full" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <path d="M5 1v8M1 5h8" />
        </svg>
      {:else if it.kind === 'diamond'}
        <span class="block size-full rotate-45 rounded-[3px] border-2 border-current"></span>
      {:else if it.kind === 'ring'}
        <span class="block size-full rounded-full border-2 border-current"></span>
      {:else}
        <Icon class="size-full" strokeWidth={1.6} />
      {/if}
    </span>
  {/each}
</div>

<style>
  .orn {
    animation-name: wander;
    animation-timing-function: ease-in-out;
    animation-iteration-count: infinite;
    will-change: transform;
  }

  @keyframes wander {
    0% {
      transform: translate(0, 0) rotate(0deg) scale(1);
    }
    25% {
      transform: translate(var(--p1)) rotate(calc(var(--rot) * 0.4)) scale(1.25);
    }
    50% {
      transform: translate(var(--p2)) rotate(var(--rot)) scale(0.8);
    }
    75% {
      transform: translate(var(--p3)) rotate(calc(var(--rot) * 0.6)) scale(1.15);
    }
    100% {
      transform: translate(0, 0) rotate(0deg) scale(1);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .orn {
      animation: none;
    }
  }
</style>
