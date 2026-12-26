<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import 'leaflet/dist/leaflet.css';
  import { MapPin, Search, RotateCcw, LoaderCircle, Navigation } from '@lucide/svelte';

  export interface RouteEstimateResult {
    pointA: { lat: number; lng: number } | null;
    pointB: { lat: number; lng: number } | null;
    oneWayKm: number;
    returnKm: number;
    roundTripKm: number;
    source: 'osrm' | 'haversine' | 'none';
  }

  let {
    onEstimateChange
  }: {
    onEstimateChange?: (result: RouteEstimateResult) => void;
  } = $props();

  // Default Head Office PT. Semesta Jaya Transport (Samarinda, Kaltim)
  const HO_SAMARINDA = { lat: -0.502183, lng: 117.153801 };

  let mapEl: HTMLDivElement | null = null;
  let LRef: typeof import('leaflet') | null = null;
  let map: import('leaflet').Map | null = null;
  let markerA: import('leaflet').Marker | null = null;
  let markerB: import('leaflet').Marker | null = null;
  let routeLine: import('leaflet').Polyline | null = null;

  let activePin = $state<'A' | 'B'>('B');
  let pointA = $state<{ lat: number; lng: number }>({ ...HO_SAMARINDA });
  let pointB = $state<{ lat: number; lng: number } | null>(null);

  let oneWayKm = $state(0);
  let returnKm = $state(0);
  let roundTripKm = $state(0);
  let calcSource = $state<'osrm' | 'haversine' | 'none'>('none');
  let calculating = $state(false);

  // Quick Nominatim Search
  let searchQuery = $state('');
  let searching = $state(false);
  let searchError = $state('');

  function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
    const R = 6371;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const h =
      sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function createPinIcon(L: typeof import('leaflet'), label: 'A' | 'B') {
    const bg = label === 'A' ? '#10b981' : '#ef4444';
    const caption = label === 'A' ? 'Titik A (Awal)' : 'Titik B (Tujuan)';
    return L.divIcon({
      className: 'sjt-pin-marker',
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-90%);">
          <div style="background:#0f172a;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:6px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.28);margin-bottom:3px;">
            ${caption}
          </div>
          <div style="width:26px;height:26px;border-radius:9999px;background:${bg};border:2.5px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:12px;">
            ${label}
          </div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0]
    });
  }

  function placeMarker(which: 'A' | 'B', coords: { lat: number; lng: number }) {
    if (!map || !LRef) return;
    const L = LRef;
    const lat = Number(coords.lat.toFixed(6));
    const lng = Number(coords.lng.toFixed(6));

    if (which === 'A') {
      pointA = { lat, lng };
      if (markerA) {
        markerA.setLatLng([lat, lng]);
      } else {
        markerA = L.marker([lat, lng], {
          draggable: true,
          icon: createPinIcon(L, 'A')
        }).addTo(map);
        markerA.on('dragend', () => {
          const p = markerA!.getLatLng();
          pointA = { lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) };
          void recalculateRoute();
        });
      }
    } else {
      pointB = { lat, lng };
      if (markerB) {
        markerB.setLatLng([lat, lng]);
      } else {
        markerB = L.marker([lat, lng], {
          draggable: true,
          icon: createPinIcon(L, 'B')
        }).addTo(map);
        markerB.on('dragend', () => {
          const p = markerB!.getLatLng();
          pointB = { lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) };
          void recalculateRoute();
        });
      }
    }
  }

  async function recalculateRoute() {
    if (!pointA || !pointB || !map || !LRef) return;
    const L = LRef;
    calculating = true;

    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${pointA.lng},${pointA.lat};${pointB.lng},${pointB.lat}?overview=full&geometries=geojson`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('OSRM unavailable');
      const json = await res.json();
      const route = json?.routes?.[0];
      if (!route) throw new Error('No route found');

      const distKm = Math.max(1, Math.round(Number(route.distance) / 1000));
      oneWayKm = distKm;
      returnKm = distKm;
      roundTripKm = distKm * 2;
      calcSource = 'osrm';

      const coords: [number, number][] = (route.geometry.coordinates as [number, number][]).map(
        ([lng, lat]) => [lat, lng]
      );
      if (routeLine) routeLine.remove();
      routeLine = L.polyline(coords, {
        color: '#2563eb',
        weight: 4,
        opacity: 0.88
      }).addTo(map);
      map.fitBounds(routeLine.getBounds(), { padding: [32, 32], maxZoom: 13 });
    } catch {
      // Fallback: Haversine * 1.25 faktor jalan raya
      const straight = haversineKm(pointA, pointB);
      const distKm = Math.max(1, Math.round(straight * 1.25));
      oneWayKm = distKm;
      returnKm = distKm;
      roundTripKm = distKm * 2;
      calcSource = 'haversine';

      if (routeLine) routeLine.remove();
      routeLine = L.polyline(
        [
          [pointA.lat, pointA.lng],
          [pointB.lat, pointB.lng]
        ],
        {
          color: '#2563eb',
          weight: 3.5,
          opacity: 0.85,
          dashArray: '8 6'
        }
      ).addTo(map);
      map.fitBounds(routeLine.getBounds(), { padding: [36, 36], maxZoom: 13 });
    } finally {
      calculating = false;
      onEstimateChange?.({
        pointA,
        pointB,
        oneWayKm,
        returnKm,
        roundTripKm,
        source: calcSource
      });
    }
  }

  interface LocationSuggestion {
    display_name: string;
    lat: string;
    lon: string;
    place_id: number;
  }

  let suggestions = $state<LocationSuggestion[]>([]);
  let showSuggestions = $state(false);
  let loadingMoreSuggestions = $state(false);
  let hasMoreSuggestions = $state(false);
  let suggestTimer: ReturnType<typeof setTimeout> | null = null;
  let suggestAbort: AbortController | null = null;

  async function selectSuggestion(item: LocationSuggestion) {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    searchQuery = item.display_name.split(',').slice(0, 2).join(', ').trim();
    showSuggestions = false;
    suggestions = [];
    hasMoreSuggestions = false;
    searchError = '';
    placeMarker(activePin, { lat, lng });
    if (pointB) {
      await recalculateRoute();
    } else {
      map?.setView([lat, lng], 12, { animate: true });
    }
  }

  async function loadMoreSuggestions() {
    const q = searchQuery.trim();
    if (!q || loadingMoreSuggestions || !hasMoreSuggestions) return;
    loadingMoreSuggestions = true;
    try {
      const excludeIds = suggestions.map((s) => s.place_id).join(',');
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=id&q=${encodeURIComponent(q)}&exclude_place_ids=${encodeURIComponent(excludeIds)}`;
      const res = await fetch(url);
      if (!res.ok) return;
      const items = (await res.json()) as LocationSuggestion[];
      if (!Array.isArray(items) || items.length === 0) {
        hasMoreSuggestions = false;
        return;
      }
      const existing = new Set(suggestions.map((s) => s.place_id));
      const uniqueNew = items.filter((item) => !existing.has(item.place_id));
      suggestions = [...suggestions, ...uniqueNew];
      hasMoreSuggestions = items.length === 5 && uniqueNew.length > 0;
    } catch {
      // Abaikan jika gagal memuat tambahan
    } finally {
      loadingMoreSuggestions = false;
    }
  }

  function handleSearchInput() {
    searchError = '';
    if (suggestTimer) clearTimeout(suggestTimer);
    if (suggestAbort) suggestAbort.abort();

    const q = searchQuery.trim();
    if (q.length < 3) {
      suggestions = [];
      hasMoreSuggestions = false;
      showSuggestions = false;
      return;
    }

    suggestTimer = setTimeout(async () => {
      const controller = new AbortController();
      suggestAbort = controller;
      searching = true;
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=id&q=${encodeURIComponent(q)}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const items = (await res.json()) as LocationSuggestion[];
        if (!Array.isArray(items)) return;
        suggestions = items;
        hasMoreSuggestions = items.length === 5;
        showSuggestions = items.length > 0;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      } finally {
        if (suggestAbort === controller) searching = false;
      }
    }, 350);
  }

  async function handleSearchLocation() {
    const q = searchQuery.trim();
    if (!q) return;
    if (suggestTimer) clearTimeout(suggestTimer);
    if (suggestAbort) suggestAbort.abort();
    searching = true;
    searchError = '';
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=id&q=${encodeURIComponent(q)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Gagal mencari lokasi');
      const items = (await res.json()) as LocationSuggestion[];
      if (!Array.isArray(items) || items.length === 0) {
        suggestions = [];
        showSuggestions = false;
        searchError = `Lokasi "${q}" tidak ditemukan.`;
        return;
      }
      if (items.length === 1) {
        await selectSuggestion(items[0]);
      } else {
        suggestions = items;
        showSuggestions = true;
      }
    } catch {
      searchError = 'Gagal mencari lokasi. Anda dapat klik langsung di peta.';
    } finally {
      searching = false;
    }
  }

  function resetPoints() {
    pointA = { ...HO_SAMARINDA };
    pointB = null;
    oneWayKm = 0;
    returnKm = 0;
    roundTripKm = 0;
    calcSource = 'none';
    activePin = 'B';
    searchError = '';
    if (markerB) {
      markerB.remove();
      markerB = null;
    }
    if (routeLine) {
      routeLine.remove();
      routeLine = null;
    }
    placeMarker('A', HO_SAMARINDA);
    map?.setView([HO_SAMARINDA.lat, HO_SAMARINDA.lng], 10, { animate: true });
    onEstimateChange?.({
      pointA,
      pointB: null,
      oneWayKm: 0,
      returnKm: 0,
      roundTripKm: 0,
      source: 'none'
    });
  }

  onMount(async () => {
    if (!mapEl) return;
    const L = await import('leaflet');
    LRef = L;

    map = L.map(mapEl, {
      center: [HO_SAMARINDA.lat, HO_SAMARINDA.lng],
      zoom: 10,
      zoomControl: true
    });

    const streetLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, TomTom, Garmin, OpenStreetMap contributors',
        maxZoom: 19,
        maxNativeZoom: 18
      }
    ).addTo(map);
    const satelliteLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
        maxZoom: 19,
        maxNativeZoom: 18
      }
    );
    L.control.layers(
      { 'Peta Jalan': streetLayer, 'Satelit Bumi': satelliteLayer },
      undefined,
      { position: 'topright' }
    ).addTo(map);

    placeMarker('A', HO_SAMARINDA);

    map.on('click', (ev: import('leaflet').LeafletMouseEvent) => {
      placeMarker(activePin, { lat: ev.latlng.lat, lng: ev.latlng.lng });
      if (activePin === 'A' && !pointB) {
        activePin = 'B';
      }
      if (pointA && pointB) {
        void recalculateRoute();
      }
    });

    // Pastikan ukuran tile valid setelah animasi modal selesai
    setTimeout(() => {
      map?.invalidateSize();
    }, 240);
  });

  onDestroy(() => {
    if (suggestTimer) clearTimeout(suggestTimer);
    if (suggestAbort) suggestAbort.abort();
    if (map) {
      map.remove();
      map = null;
    }
  });
</script>

<div class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex items-center gap-1.5">
      <Navigation class="size-4 text-brand-600 dark:text-brand-400" />
      <span class="text-xs font-bold text-slate-800 dark:text-slate-100">
        Peta Estimasi Jarak Pulang-Pergi (Titik A ↔ Titik B × 2)
      </span>
    </div>

    <!-- Pin Selector & Reset -->
    <div class="flex items-center gap-1.5">
      <button
        type="button"
        onclick={() => (activePin = 'A')}
        class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition
          {activePin === 'A'
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300'}"
      >
        <MapPin class="size-3" /> Titik A (Awal)
      </button>
      <button
        type="button"
        onclick={() => (activePin = 'B')}
        class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition
          {activePin === 'B'
            ? 'bg-rose-600 text-white shadow-xs'
            : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300'}"
      >
        <MapPin class="size-3" /> Titik B (Tujuan)
      </button>
      <button
        type="button"
        title="Reset titik peta ke Head Office Samarinda"
        onclick={resetPoints}
        class="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
      >
        <RotateCcw class="size-3.5" />
      </button>
    </div>
  </div>

  <!-- Search Box -->
  <div class="mt-2.5 flex gap-2">
    <div class="relative flex-1">
      <Search class="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
      <input
        type="text"
        bind:value={searchQuery}
        oninput={handleSearchInput}
        onfocus={() => {
          if (suggestions.length > 0) showSuggestions = true;
        }}
        onblur={() => {
          setTimeout(() => (showSuggestions = false), 150);
        }}
        onkeydown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (showSuggestions && suggestions.length > 0) {
              void selectSuggestion(suggestions[0]);
            } else {
              void handleSearchLocation();
            }
          } else if (e.key === 'Escape') {
            showSuggestions = false;
          }
        }}
        autocomplete="off"
        placeholder="Cari lokasi untuk Titik {activePin} (misal: Balikpapan, Sangatta, Bontang)..."
        class="w-full rounded-xl border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-800 focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      />
      {#if showSuggestions && suggestions.length > 0}
        <ul
          role="listbox"
          aria-label="Rekomendasi lokasi"
          class="absolute right-0 left-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          {#each suggestions as item (item.place_id)}
            {@const parts = item.display_name.split(',')}
            <li>
              <button
                type="button"
                role="option"
                aria-selected="false"
                onmousedown={(e) => {
                  e.preventDefault();
                  void selectSuggestion(item);
                }}
                class="flex w-full items-start gap-2 px-3 py-2 text-left text-xs transition hover:bg-brand-50 dark:hover:bg-slate-800"
              >
                <MapPin class="mt-0.5 size-3.5 shrink-0 text-brand-500" />
                <div class="min-w-0">
                  <p class="truncate font-semibold text-slate-800 dark:text-slate-100">{parts[0]}</p>
                  <p class="truncate text-[10.5px] text-slate-400">{parts.slice(1).join(',').trim()}</p>
                </div>
              </button>
            </li>
          {/each}
          {#if hasMoreSuggestions}
            <li class="border-t border-slate-100 pt-1 dark:border-slate-800">
              <button
                type="button"
                disabled={loadingMoreSuggestions}
                onmousedown={(e) => {
                  e.preventDefault();
                  void loadMoreSuggestions();
                }}
                class="flex w-full items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-semibold text-brand-600 transition hover:bg-brand-50 disabled:opacity-60 dark:text-brand-400 dark:hover:bg-slate-800"
              >
                {#if loadingMoreSuggestions}
                  <LoaderCircle class="size-3 animate-spin" />
                  <span>Memuat 5 lokasi lainnya...</span>
                {:else}
                  <span>Tampilkan 5 rekomendasi lagi</span>
                {/if}
              </button>
            </li>
          {/if}
        </ul>
      {/if}
    </div>
    <button
      type="button"
      disabled={searching}
      onclick={handleSearchLocation}
      class="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-brand-600 dark:hover:bg-brand-700"
    >
      {#if searching}
        <LoaderCircle class="size-3.5 animate-spin" />
      {/if}
      Cari
    </button>
  </div>

  {#if searchError}
    <p class="mt-1 text-[11px] text-rose-600 dark:text-rose-400">{searchError}</p>
  {/if}

  <!-- Leaflet Map Container -->
  <div class="relative mt-2.5 h-56 w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
    <div bind:this={mapEl} class="z-0 h-full w-full"></div>
    {#if calculating}
      <div class="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-950/25 backdrop-blur-[1px]">
        <div class="flex items-center gap-2 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-lg dark:bg-slate-900 dark:text-white">
          <LoaderCircle class="size-3.5 animate-spin text-brand-500" /> Menghitung rute jalan...
        </div>
      </div>
    {/if}
  </div>

  <!-- Round-Trip Distance Breakdown Strip -->
  <div class="mt-2.5 grid grid-cols-3 gap-2 rounded-xl bg-white p-2.5 text-xs shadow-2xs dark:bg-slate-900/90">
    <div>
      <p class="text-[10px] font-medium text-slate-400">Pergi (Titik A → B)</p>
      <p class="font-bold tabular-nums text-slate-800 dark:text-slate-100">
        {oneWayKm > 0 ? `${oneWayKm.toLocaleString('id-ID')} km` : 'Klik peta / cari'}
      </p>
    </div>
    <div>
      <p class="text-[10px] font-medium text-slate-400">Pulang (Titik B → A)</p>
      <p class="font-bold tabular-nums text-slate-800 dark:text-slate-100">
        {returnKm > 0 ? `${returnKm.toLocaleString('id-ID')} km` : '—'}
      </p>
    </div>
    <div>
      <p class="text-[10px] font-medium text-slate-400">Total Estimasi PP (× 2)</p>
      <p class="font-bold tabular-nums text-brand-600 dark:text-brand-400">
        {roundTripKm > 0 ? `${roundTripKm.toLocaleString('id-ID')} km` : '0 km'}
      </p>
    </div>
  </div>
</div>
