<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import 'leaflet/dist/leaflet.css';
  import { MapPin } from '@lucide/svelte';

  let {
    lat = null,
    lng = null,
    label = 'Titik Lokasi',
    onPick
  }: {
    lat?: number | null;
    lng?: number | null;
    label?: string;
    onPick?: (coords: { lat: number; lng: number }) => void;
  } = $props();

  const DEFAULT_CENTER = { lat: -0.471083, lng: 117.170424 };

  let mapEl: HTMLDivElement | null = null;
  let LRef: typeof import('leaflet') | null = null;
  let map: import('leaflet').Map | null = null;
  let marker: import('leaflet').Marker | null = null;

  function placePin(coords: { lat: number; lng: number }, emit = true) {
    if (!map || !LRef) return;
    const L = LRef;
    const icon = L.divIcon({
      className: 'sjt-point-marker',
      html: `<div style="width:22px;height:22px;border-radius:9999px;background:#ef4444;border:2.5px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,0.35);transform:translate(-50%,-50%);"></div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0]
    });

    if (marker) {
      marker.setLatLng([coords.lat, coords.lng]);
    } else {
      marker = L.marker([coords.lat, coords.lng], { icon, draggable: true }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker?.getLatLng();
        if (pos) {
          const rounded = { lat: Number(pos.lat.toFixed(7)), lng: Number(pos.lng.toFixed(7)) };
          onPick?.(rounded);
        }
      });
    }

    if (emit) {
      onPick?.({ lat: Number(coords.lat.toFixed(7)), lng: Number(coords.lng.toFixed(7)) });
    }
  }

  onMount(async () => {
    if (!mapEl) return;
    const L = await import('leaflet');
    LRef = L;
    const center =
      lat !== null && lng !== null ? { lat, lng } : { ...DEFAULT_CENTER };

    map = L.map(mapEl, { zoomControl: true }).setView([center.lat, center.lng], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    if (lat !== null && lng !== null) {
      placePin({ lat, lng }, false);
    }

    map.on('click', (e) => {
      placePin({ lat: e.latlng.lat, lng: e.latlng.lng }, true);
    });

    setTimeout(() => map?.invalidateSize(), 150);
  });

  onDestroy(() => {
    map?.remove();
    map = null;
    marker = null;
  });
</script>

<div class="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
  <div class="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
    <span class="inline-flex items-center gap-1.5">
      <MapPin class="size-3.5 text-red-500" />
      {label} — klik peta untuk menentukan titik
    </span>
    {#if lat !== null && lng !== null}
      <span class="font-mono text-[10px] text-slate-500">{lat.toFixed(6)}, {lng.toFixed(6)}</span>
    {/if}
  </div>
  <div bind:this={mapEl} class="h-44 w-full"></div>
</div>
