<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import 'leaflet/dist/leaflet.css';

  export interface MapFleetItem {
    vehicleId: number;
    vehicleCode: string;
    plateNumber: string;
    vehicleType: string;
    latitude: number | null;
    longitude: number | null;
    speedKmh: number;
    lastTrackedAt: string | null;
    status: 'ON_TRIP' | 'READY' | 'INACTIVE';
    activeTrip: {
      id: number;
      spjCode: string;
      customerName: string;
      destination: string;
      driverName: string;
    } | null;
  }

  export interface RoutePoint {
    id: string;
    latitude: number;
    longitude: number;
    speedKmh: number;
    eventType: string;
    recordedAt: string;
  }

  let {
    fleet = [],
    selectedVehicleId = null,
    routePoints = [],
    routeLabel = '',
    onSelectVehicle
  }: {
    fleet: MapFleetItem[];
    selectedVehicleId?: number | null;
    routePoints?: RoutePoint[];
    routeLabel?: string;
    onSelectVehicle?: (vehicleId: number) => void;
  } = $props();

  // Default Samarinda, Kalimantan Timur (HQ PT. Semesta Jaya Transport)
  const SAMARINDA_CENTER: [number, number] = [-0.502183, 117.153801];

  let mapContainer: HTMLDivElement | null = null;
  let LRef: typeof import('leaflet') | null = null;
  let map: import('leaflet').Map | null = null;
  let markers = new Map<number, import('leaflet').Marker>();
  let routeLayer: import('leaflet').LayerGroup | null = null;
  let mapReady = $state(false);

  function buildTruckIcon(L: typeof import('leaflet'), item: MapFleetItem, isSelected: boolean) {
    const isOnTrip = item.status === 'ON_TRIP';
    const bg = isOnTrip ? '#f59e0b' : '#10b981';
    const ring = isSelected
      ? '0 0 0 4px rgba(59,130,246,0.45), 0 6px 16px rgba(15,23,42,0.35)'
      : '0 4px 12px rgba(15,23,42,0.28)';

    return L.divIcon({
      className: 'sjt-truck-marker',
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-85%);">
          <div style="background:#0f172a;color:#fff;font-family:ui-monospace,monospace;font-size:10px;font-weight:700;padding:2px 6px;border-radius:6px;white-space:nowrap;border:1px solid rgba(255,255,255,0.22);box-shadow:0 2px 6px rgba(0,0,0,0.25);margin-bottom:3px;">
            ${item.plateNumber}
          </div>
          <div style="width:26px;height:26px;border-radius:9999px;background:${bg};border:2.5px solid #ffffff;box-shadow:${ring};display:flex;align-items:center;justify-content:center;color:#ffffff;font-size:12px;font-weight:800;">
            ${isOnTrip ? '●' : '✓'}
          </div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0]
    });
  }

  function buildPopupHtml(item: MapFleetItem) {
    const statusText = item.status === 'ON_TRIP' ? 'ON TRIP' : 'SIAP JALAN';
    const statusColor = item.status === 'ON_TRIP' ? '#d97706' : '#059669';
    const tripHtml = item.activeTrip
      ? `
        <div style="margin-top:6px;padding-top:6px;border-top:1px solid #e2e8f0;font-size:11px;">
          <div><strong>SPJ:</strong> ${item.activeTrip.spjCode}</div>
          <div><strong>Driver:</strong> ${item.activeTrip.driverName}</div>
          <div><strong>Tujuan:</strong> ${item.activeTrip.destination}</div>
          <a href="/spj?spjId=${item.activeTrip.id}" style="display:inline-block;margin-top:6px;color:#2563eb;font-weight:600;text-decoration:none;">Buka Detail SPJ →</a>
        </div>
      `
      : `<div style="margin-top:4px;font-size:11px;color:#64748b;">Tidak sedang menjalankan trip aktif.</div>`;

    const trackedText = item.lastTrackedAt
      ? new Intl.DateTimeFormat('id-ID', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit'
        }).format(new Date(item.lastTrackedAt))
      : 'Belum ada sinyal GPS';

    return `
      <div style="min-width:190px;font-family:Inter,system-ui,sans-serif;color:#0f172a;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <strong style="font-size:13px;font-family:ui-monospace,monospace;">${item.plateNumber}</strong>
          <span style="font-size:10px;font-weight:700;color:${statusColor};">${statusText}</span>
        </div>
        <div style="font-size:11px;color:#64748b;margin-top:2px;">${item.vehicleType} • ${item.speedKmh.toFixed(0)} km/j</div>
        <div style="font-size:10px;color:#94a3b8;margin-top:2px;">Update: ${trackedText}</div>
        ${tripHtml}
      </div>
    `;
  }

  function syncMarkers() {
    if (!map || !LRef) return;
    const L = LRef;
    const activeIds = new Set<number>();

    for (const item of fleet) {
      if (item.latitude === null || item.longitude === null) continue;
      activeIds.add(item.vehicleId);
      const isSelected = selectedVehicleId === item.vehicleId;
      const existing = markers.get(item.vehicleId);

      if (existing) {
        existing.setLatLng([item.latitude, item.longitude]);
        existing.setIcon(buildTruckIcon(L, item, isSelected));
        existing.setPopupContent(buildPopupHtml(item));
      } else {
        const marker = L.marker([item.latitude, item.longitude], {
          icon: buildTruckIcon(L, item, isSelected)
        })
          .addTo(map)
          .bindPopup(buildPopupHtml(item));

        marker.on('click', () => {
          onSelectVehicle?.(item.vehicleId);
        });
        markers.set(item.vehicleId, marker);
      }
    }

    for (const [vid, marker] of markers.entries()) {
      if (!activeIds.has(vid)) {
        marker.remove();
        markers.delete(vid);
      }
    }
  }

  function syncRoute() {
    if (!map || !LRef) return;
    const L = LRef;
    if (routeLayer) {
      routeLayer.clearLayers();
    } else {
      routeLayer = L.layerGroup().addTo(map);
    }

    if (routePoints.length === 0) return;

    const latLngs: [number, number][] = routePoints.map((p) => [p.latitude, p.longitude]);
    const poly = L.polyline(latLngs, {
      color: '#2563eb',
      weight: 4,
      opacity: 0.85,
      dashArray: '8 6'
    });
    poly.addTo(routeLayer);

    const first = routePoints[0];
    const last = routePoints[routePoints.length - 1];
    L.circleMarker([first.latitude, first.longitude], {
      radius: 6,
      color: '#ffffff',
      weight: 2,
      fillColor: '#10b981',
      fillOpacity: 1
    })
      .bindPopup(`<strong>Mulai Rute</strong><br/>${routeLabel}<br/>Event: ${first.eventType}`)
      .addTo(routeLayer);

    if (routePoints.length > 1) {
      L.circleMarker([last.latitude, last.longitude], {
        radius: 6,
        color: '#ffffff',
        weight: 2,
        fillColor: '#ef4444',
        fillOpacity: 1
      })
        .bindPopup(`<strong>Titik Terakhir</strong><br/>${routeLabel}<br/>Event: ${last.eventType}`)
        .addTo(routeLayer);
    }

    map.fitBounds(poly.getBounds(), { padding: [36, 36], maxZoom: 14 });
  }

  export function focusSamarinda() {
    if (!map) return;
    map.setView(SAMARINDA_CENTER, 11, { animate: true });
  }

  export function focusVehicle(vehicleId: number) {
    if (!map) return;
    const item = fleet.find((f) => f.vehicleId === vehicleId);
    if (item && item.latitude !== null && item.longitude !== null) {
      map.setView([item.latitude, item.longitude], 14, { animate: true });
      markers.get(vehicleId)?.openPopup();
    }
  }

  $effect(() => {
    if (!mapReady) return;
    // Track reactive dependencies
    void fleet;
    void selectedVehicleId;
    syncMarkers();
  });

  $effect(() => {
    if (!mapReady) return;
    void routePoints;
    void routeLabel;
    syncRoute();
  });

  onMount(async () => {
    if (!mapContainer) return;
    const L = await import('leaflet');
    LRef = L;

    map = L.map(mapContainer, {
      center: SAMARINDA_CENTER,
      zoom: 11,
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

    mapReady = true;
    syncMarkers();
    syncRoute();
  });

  onDestroy(() => {
    if (map) {
      map.remove();
      map = null;
    }
    markers.clear();
  });
</script>

<div class="relative h-[420px] w-full overflow-hidden bg-slate-100 dark:bg-slate-950">
  <div bind:this={mapContainer} class="h-full w-full z-0"></div>
</div>
