<script lang="ts">
  import { FileText, ScanLine, MapPin, Fuel, Wallet, Calculator, Wrench, ShieldCheck } from '@lucide/svelte';

  // Ornamen fitur aplikasi (posisi dalam %, delay animasi dalam detik)
  const features = [
    { icon: FileText, label: 'SPJ Digital', top: '4%', left: '2%', delay: 0, tone: 'text-brand-600 dark:text-brand-300' },
    { icon: ScanLine, label: 'OCR Odometer AI', top: '10%', left: '62%', delay: 1.2, tone: 'text-violet-600 dark:text-violet-300' },
    { icon: MapPin, label: 'Live GPS Tracking', top: '34%', left: '-2%', delay: 2.1, tone: 'text-emerald-600 dark:text-emerald-300' },
    { icon: Fuel, label: 'Log BBM', top: '30%', left: '78%', delay: 0.6, tone: 'text-amber-600 dark:text-amber-300' },
    { icon: Wallet, label: 'Uang Dinas', top: '78%', left: '0%', delay: 1.8, tone: 'text-sky-600 dark:text-sky-300' },
    { icon: Calculator, label: 'Form Dinas', top: '84%', left: '40%', delay: 0.9, tone: 'text-pink-600 dark:text-pink-300' },
    { icon: Wrench, label: 'Riwayat Service', top: '70%', left: '70%', delay: 2.6, tone: 'text-orange-600 dark:text-orange-300' },
    { icon: ShieldCheck, label: 'Hak Akses Dinamis', top: '-2%', left: '34%', delay: 3.2, tone: 'text-teal-600 dark:text-teal-300' }
  ];
  // Gumpalan asap: nilai deterministik (pseudo-acak) agar tiap gumpalan unik & tidak berulang pola
  const PUFFS = 16;
  const DUR = 5.2;
  const puffs = Array.from({ length: PUFFS }, (_, i) => {
    const r = (n: number) => Math.abs(Math.sin((i + 1) * n)) ;
    return {
      r: 6 + r(12.9898) * 6,
      delay: -(i * DUR) / PUFFS,
      dur: DUR + r(78.233) * 1.6,
      x1: -(10 + r(39.346) * 16),
      x2: -(28 + r(11.135) * 30),
      x3: -(50 + r(93.989) * 50),
      peak: 0.45 + r(5.321) * 0.3
    };
  });
</script>

<div class="scene relative mx-auto aspect-[5/4] w-full max-w-3xl select-none">
  <!-- Truk -->
  <svg viewBox="0 0 420 240" class="overflow-visible absolute top-1/2 left-1/2 w-[88%] -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
    <defs>
      <linearGradient id="box" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3b82f6" />
        <stop offset="1" stop-color="#1d4ed8" />
      </linearGradient>
      <linearGradient id="cab" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#8b5cf6" />
        <stop offset="1" stop-color="#5b21b6" />
      </linearGradient>
      <radialGradient id="smokeGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0" class="s-core" stop-opacity="0.85" />
        <stop offset="0.55" class="s-core" stop-opacity="0.4" />
        <stop offset="1" class="s-core" stop-opacity="0" />
      </radialGradient>
      <filter id="smokeFx" x="-60" y="-160" width="360" height="260" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.035 0.05" numOctaves="3" seed="7" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="26" xChannelSelector="R" yChannelSelector="G" result="warp" />
        <feGaussianBlur in="warp" stdDeviation="2.2" />
      </filter>
    </defs>

    <!-- Jalan -->
    <rect x="0" y="206" width="420" height="34" fill="#0f172a" />
    <line x1="0" y1="223" x2="420" y2="223" stroke="#475569" stroke-width="3" stroke-dasharray="26 22" class="road" />

    <!-- Asap knalpot (gumpalan lembut + distorsi turbulensi = tampak organik) -->
    <g filter="url(#smokeFx)">
      {#each puffs as p}
        <circle
          class="puff"
          cx="261"
          cy="38"
          r={p.r}
          fill="url(#smokeGrad)"
          style="animation-duration:{p.dur}s;animation-delay:{p.delay}s;--x1:{p.x1}px;--x2:{p.x2}px;--x3:{p.x3}px;--peak:{p.peak};"
        />
      {/each}
    </g>

    <g class="truck">
      <!-- Bak -->
      <rect x="20" y="52" width="230" height="124" rx="10" fill="url(#box)" />
      <rect x="20" y="52" width="230" height="14" rx="7" fill="#fff" opacity="0.12" />
      <text x="135" y="124" text-anchor="middle" font-size="22" font-weight="700" fill="#fff" letter-spacing="2">SJT</text>
      <text x="135" y="146" text-anchor="middle" font-size="10" fill="#bfdbfe" letter-spacing="3">TRANSPORT</text>
      <line x1="20" y1="162" x2="250" y2="162" stroke="#fff" stroke-opacity="0.25" />

      <!-- Sasis -->
      <rect x="14" y="174" width="372" height="14" rx="4" fill="#1e293b" />

      <!-- Knalpot -->
      <rect x="256" y="44" width="9" height="42" rx="3" fill="#94a3b8" />
      <rect x="254" y="40" width="13" height="6" rx="2" fill="#cbd5e1" />

      <!-- Kabin -->
      <path d="M256 82 h62 q14 0 24 10 l32 34 q6 6 6 16 v32 h-124 z" fill="url(#cab)" />
      <path d="M270 94 h44 q8 0 14 6 l22 24 h-80 z" fill="#bae6fd" opacity="0.9" />
      <path d="M270 94 h20 l-14 30 h-6 z" fill="#fff" opacity="0.25" />
      <rect x="372" y="150" width="14" height="10" rx="3" fill="#fde68a" />
      <rect x="374" y="168" width="14" height="8" rx="2" fill="#475569" />
      <circle cx="262" cy="143" r="3" fill="#fff" opacity="0.5" />

      <!-- Roda -->
      {#each [78, 150, 318] as cx}
        <g transform="translate({cx} 196)">
          <circle r="22" fill="#0f172a" />
          <g class="wheel">
            <circle r="13" fill="#64748b" />
            <circle r="5" fill="#0f172a" />
            <line x1="-13" y1="0" x2="13" y2="0" stroke="#0f172a" stroke-width="2" />
            <line x1="0" y1="-13" x2="0" y2="13" stroke="#0f172a" stroke-width="2" />
          </g>
        </g>
      {/each}
    </g>
  </svg>

  <!-- Ornamen fitur -->
  {#each features as f}
    <div class="chip absolute" style="top: {f.top}; left: {f.left}; animation-delay: {f.delay}s;">
      <div class="flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-3.5 py-2 text-xs font-medium text-slate-700 shadow-lg shadow-slate-900/10 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.07] dark:text-slate-200 dark:shadow-black/20">
        <f.icon class="size-4 {f.tone}" />
        <span class="whitespace-nowrap">{f.label}</span>
      </div>
    </div>
  {/each}
</div>

<style>
  .truck {
    animation: bounce 0.9s ease-in-out infinite;
    transform-box: fill-box;
  }
  .wheel {
    animation: spin 0.8s linear infinite;
    transform-box: fill-box;
    transform-origin: center;
  }
  .road {
    animation: road 0.7s linear infinite;
  }
  .puff {
    opacity: 0;
    transform-box: fill-box;
    transform-origin: center;
    animation-name: smoke;
    animation-timing-function: cubic-bezier(0.2, 0.6, 0.4, 1);
    animation-iteration-count: infinite;
  }
  .s-core {
    stop-color: #64748b;
  }
  :global(.dark) .s-core {
    stop-color: #e2e8f0;
  }

  .chip {
    animation: chip-float 5s ease-in-out infinite;
  }


  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  @keyframes bounce {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-2px); }
  }
  @keyframes road {
    to { stroke-dashoffset: 48; }
  }
  @keyframes smoke {
    0% {
      opacity: 0;
      transform: translate(0, 0) scale(0.5);
    }
    10% {
      opacity: var(--peak);
    }
    40% {
      transform: translate(var(--x1), -34px) scale(1.5);
    }
    70% {
      opacity: calc(var(--peak) * 0.5);
      transform: translate(var(--x2), -72px) scale(2.6);
    }
    100% {
      opacity: 0;
      transform: translate(var(--x3), -112px) scale(3.8);
    }
  }  @keyframes chip-float {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-10px); }
  }

  @media (prefers-reduced-motion: reduce) {
    .truck, .wheel, .road, .puff, .chip {
      animation: none;
    }
  }
</style>
