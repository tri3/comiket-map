import { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import { ArrowLeftRight, Camera, Compass, Info, Moon, Navigation, Sun, Users, Wifi, WifiOff, Route as RouteIcon, X } from 'lucide-react';
import { useMapStore } from '../store/useMapStore';
import { generateWest1GeoData } from '../lib/west1Geometry';
import { getCatalogColor, parseSpaceCode } from '../lib/spaceParser';
import {
  buildHallTransferRoute,
  buildWest1Route,
  HALL_TRANSFER_LIST,
  SUPPORTED_HALLS,
  type HallTransferKey,
} from '../lib/routeOptimizer';
import { preloadOfflineSprites, registerOfflineCanvasSprites } from '../lib/canvasSprites';
import { C109_QUEUE_DATASET, type QueueCategoryId } from '../data/queues/c109';
import { C109_COSPLAY_DATASET } from '../data/cosplay/c109';
import type { FavoriteCircle } from '../types';

const OPENFREEMAP_LIGHT_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const OPENFREEMAP_DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';

const OFFLINE_DARK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  name: 'Comiket Offline Dark',
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#0b1120' },
    },
  ],
};

const OFFLINE_LIGHT_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  name: 'Comiket Offline Light',
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#f1f5f9' },
    },
  ],
};

const HIT_RADIUS_PX = 22; // 44x44px minimum tap target
const NEARBY_FAV_RADIUS_PX = 84;

export function ComiketMap() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const cameraRef = useRef<{ center: [number, number]; zoom: number } | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [styleError, setStyleError] = useState(false);

  const circles = useMapStore((s) => s.circles);
  const dayFilter = useMapStore((s) => s.dayFilter);
  const showVisited = useMapStore((s) => s.showVisited);
  const showRoute = useMapStore((s) => s.showRoute);
  const showDestinationMode = useMapStore((s) => s.showDestinationMode);
  const setShowDestinationMode = useMapStore((s) => s.setShowDestinationMode);
  const routeMode = useMapStore((s) => s.routeMode);
  const setRouteMode = useMapStore((s) => s.setRouteMode);
  const transferFromHall = useMapStore((s) => s.transferFromHall);
  const transferToHall = useMapStore((s) => s.transferToHall);
  const setTransferFromHall = useMapStore((s) => s.setTransferFromHall);
  const setTransferToHall = useMapStore((s) => s.setTransferToHall);
  const swapTransferHalls = useMapStore((s) => s.swapTransferHalls);
  const showQueues = useMapStore((s) => s.showQueues);
  const activeQueueMode = useMapStore((s) => s.activeQueueMode);
  const showCosplay = useMapStore((s) => s.showCosplay);
  const priorityFirstRoute = useMapStore((s) => s.priorityFirstRoute);
  const setPriorityFirstRoute = useMapStore((s) => s.setPriorityFirstRoute);
  const southToEastMode = useMapStore((s) => s.southToEastMode);
  const setSouthToEastMode = useMapStore((s) => s.setSouthToEastMode);
  const basemapMode = useMapStore((s) => s.basemapMode);
  const orientationMode = useMapStore((s) => s.orientationMode);
  const theme = useMapStore((s) => s.theme);
  const setBasemapMode = useMapStore((s) => s.setBasemapMode);
  const toggleOrientationMode = useMapStore((s) => s.toggleOrientationMode);
  const toggleTheme = useMapStore((s) => s.toggleTheme);
  const setShowRoute = useMapStore((s) => s.setShowRoute);
  const setShowQueues = useMapStore((s) => s.setShowQueues);
  const setActiveQueueMode = useMapStore((s) => s.setActiveQueueMode);
  const setSelectedQueueCategory = useMapStore((s) => s.setSelectedQueueCategory);
  const setShowCosplay = useMapStore((s) => s.setShowCosplay);
  const setSelectedCosplayId = useMapStore((s) => s.setSelectedCosplayId);
  const setOriginCircleId = useMapStore((s) => s.setOriginCircleId);
  const isLight = theme === 'light';
  const selectedSpaceKey = useMapStore((s) => s.selectedSpaceKey);
  const originCircleId = useMapStore((s) => s.originCircleId);
  const calibration = useMapStore((s) => s.calibration);
  const focusRequest = useMapStore((s) => s.focusRequest);
  const selectSpace = useMapStore((s) => s.selectSpace);

  const [showRouteClearConfirm, setShowRouteClearConfirm] = useState(false);
  const [dontAskRouteClearAgain, setDontAskRouteClearAgain] = useState(false);
  const [rightMenuCollapsed, setRightMenuCollapsed] = useState(false);
  const [leftMenuCollapsed, setLeftMenuCollapsed] = useState(false);
  const [showRouteHelp, setShowRouteHelp] = useState(false);
  const hasLeftMenu = showRoute || showQueues || showCosplay;

  // Auto-tuck side menus when entering Destination Mode so text stays uncluttered,
  // while keeping their edge triangle handles ready to pull out anytime.
  useEffect(() => {
    if (showDestinationMode) {
      setRightMenuCollapsed(true);
      setLeftMenuCollapsed(true);
    } else {
      setRightMenuCollapsed(false);
      setLeftMenuCollapsed(false);
    }
  }, [showDestinationMode]);

  const handleRequestClearRoute = () => {
    try {
      if (localStorage.getItem('comiket-map:skip-route-clear-confirm:v1') === '1') {
        setOriginCircleId(null);
        setShowRoute(false);
        return;
      }
    } catch {
      // ignore storage errors
    }
    setDontAskRouteClearAgain(false);
    setShowRouteClearConfirm(true);
  };

  const handleConfirmClearRoute = () => {
    if (dontAskRouteClearAgain) {
      try {
        localStorage.setItem('comiket-map:skip-route-clear-confirm:v1', '1');
      } catch {
        // ignore
      }
    }
    setShowRouteClearConfirm(false);
    setOriginCircleId(null);
    setShowRoute(false);
  };

  const west1Geo = useMemo(() => generateWest1GeoData(calibration), [calibration]);
  // 3 locked orientations:
  // - north:          bearingDeg - 180 (-33.4 deg, North/Station up, West halls vertical)
  // - south:          bearingDeg       (146.6 deg, South/Sea up, 180 deg flip)
  // - south_official: bearingDeg - 90  (56.6 deg, East up, South 1-2 matches official t->b left-to-right)
  const targetBearing =
    orientationMode === 'north'
      ? calibration.bearingDeg - 180
      : orientationMode === 'south'
        ? calibration.bearingDeg
        : calibration.bearingDeg - 90;

  // Filter circles matching current day & visibility
  const filteredCircles = useMemo(() => {
    return circles.filter((c) => {
      if (dayFilter !== 'all' && c.day !== dayFilter) return false;
      if (!showVisited && c.visited) return false;
      return true;
    });
  }, [circles, dayFilter, showVisited]);

  // Map spaceKey -> FavoriteCircle[] (West 1-2 + South 1-2)
  const favBySpaceKey = useMemo(() => {
    const map = new Map<string, FavoriteCircle[]>();
    for (const c of filteredCircles) {
      const parsed = parseSpaceCode(c.space);
      if (!parsed || !SUPPORTED_HALLS.has(parsed.hallKey)) continue;
      const list = map.get(parsed.spaceKey) ?? [];
      list.push(c);
      map.set(parsed.spaceKey, list);
    }
    return map;
  }, [filteredCircles]);

  // Compute favorites patrol route when enabled
  const routeResult = useMemo(() => {
    if (!showRoute || routeMode !== 'favorites') return null;
    return buildWest1Route(filteredCircles, west1Geo.spaceIndex, calibration, originCircleId, {
      includeVisited: showVisited,
      priorityFirst: priorityFirstRoute,
      southToEastMode,
    });
  }, [showRoute, routeMode, filteredCircles, west1Geo.spaceIndex, calibration, originCircleId, showVisited, priorityFirstRoute, southToEastMode]);

  // Compute hall-to-hall transfer route when enabled (works even with 0 favorites!)
  const hallTransferResult = useMemo(() => {
    if (!showRoute || routeMode !== 'hall-transfer') return null;
    return buildHallTransferRoute(
      transferFromHall,
      transferToHall,
      west1Geo.spaceIndex,
      calibration,
      southToEastMode
    );
  }, [showRoute, routeMode, transferFromHall, transferToHall, west1Geo.spaceIndex, calibration, southToEastMode]);

  // Enrich spaces GeoJSON with favorite/priority/visited/selected/origin properties
  const enrichedSpacesGeo = useMemo(() => {
    const features = west1Geo.spaces.features.map((f) => {
      const spaceKey = String(f.properties?.spaceKey ?? '');
      const favs = favBySpaceKey.get(spaceKey) ?? [];
      const hasFav = favs.length > 0;
      const isPriority = favs.some((c) => c.priority);
      const allVisited = hasFav && favs.every((c) => c.visited);
      const isOrigin = favs.some((c) => c.id === originCircleId);
      const statusColor = allVisited
        ? '#475569'
        : hasFav
          ? getCatalogColor(favs[0].color)
          : '#1e293b';

      return {
        ...f,
        properties: {
          ...f.properties,
          numLabel: String(f.properties?.num ?? '').padStart(2, '0'),
          hasFav,
          isPriority,
          allVisited,
          isOrigin,
          isSelected: spaceKey === selectedSpaceKey,
          fillColor: !hasFav
            ? f.properties?.isWall
              ? isLight
                ? '#94a3b8'
                : '#334155'
              : isLight
                ? '#cbd5e1'
                : '#1e293b'
            : statusColor,
        },
      };
    });
    return { type: 'FeatureCollection' as const, features };
  }, [west1Geo.spaces, favBySpaceKey, originCircleId, selectedSpaceKey, isLight]);

  // Favorite pin/badge GeoJSON (large tap-friendly markers at low/mid zoom)
  const favoritePinsGeo = useMemo<FeatureCollection<Point>>(() => {
    const features: Feature<Point>[] = [];
    for (const [spaceKey, favs] of favBySpaceKey.entries()) {
      const meta = west1Geo.spaceIndex.get(spaceKey);
      if (!meta) continue;
      const isPriority = favs.some((c) => c.priority);
      const allVisited = favs.every((c) => c.visited);
      const isOrigin = favs.some((c) => c.id === originCircleId);
      const first = favs[0];
      const badgeText = isOrigin
        ? `起${meta.block}`
        : allVisited
          ? `✓${meta.block}`
          : isPriority
            ? `★${meta.block}`
            : meta.block;

      features.push({
        type: 'Feature',
        properties: {
          spaceKey,
          label: meta.label,
          circleName: first.name,
          badgeText,
          color: allVisited ? '#64748b' : getCatalogColor(first.color),
          isPriority,
          allVisited,
          isOrigin,
          isSelected: spaceKey === selectedSpaceKey,
          count: favs.length,
        },
        geometry: {
          type: 'Point',
          coordinates: [meta.centerLng, meta.centerLat],
        },
      });
    }
    return { type: 'FeatureCollection', features };
  }, [favBySpaceKey, west1Geo.spaceIndex, originCircleId, selectedSpaceKey]);

  // Route line & numbered stops GeoJSON (supports both favorites patrol and hall-to-hall transfer)
  const routeGeo = useMemo<{
    line: FeatureCollection<LineString>;
    stops: FeatureCollection<Point>;
  }>(() => {
    if (routeMode === 'hall-transfer' && hallTransferResult) {
      const coords = hallTransferResult.pathLngLat;
      const lineFeatures: Feature<LineString>[] =
        coords.length >= 2
          ? [
              {
                type: 'Feature',
                properties: { status: 'upcoming' },
                geometry: { type: 'LineString', coordinates: coords },
              },
            ]
          : [];
      const stopFeatures: Feature<Point>[] =
        coords.length >= 2
          ? [
              {
                type: 'Feature',
                properties: { order: '1', isOrigin: true, isVisited: false, spaceKey: '' },
                geometry: { type: 'Point', coordinates: hallTransferResult.fromLngLat },
              },
              {
                type: 'Feature',
                properties: { order: '2', isOrigin: false, isVisited: false, spaceKey: '' },
                geometry: { type: 'Point', coordinates: hallTransferResult.toLngLat },
              },
            ]
          : [];
      return {
        line: { type: 'FeatureCollection', features: lineFeatures },
        stops: { type: 'FeatureCollection', features: stopFeatures },
      };
    }

    if (!routeResult || routeResult.stops.length === 0) {
      return {
        line: { type: 'FeatureCollection', features: [] },
        stops: { type: 'FeatureCollection', features: [] },
      };
    }

    const lineFeatures: Feature<LineString>[] = routeResult.segments
      .filter((seg) => seg.pathLngLat.length >= 2)
      .map((seg) => ({
        type: 'Feature',
        properties: { status: seg.status },
        geometry: { type: 'LineString', coordinates: seg.pathLngLat },
      }));

    const stopFeatures: Feature<Point>[] = routeResult.stops.map((s, idx) => ({
      type: 'Feature',
      properties: {
        order: String(idx + 1),
        isOrigin: idx === 0,
        isVisited: Boolean(s.circle.visited),
        spaceKey: s.meta.spaceKey,
      },
      geometry: {
        type: 'Point',
        coordinates: [s.meta.centerLng, s.meta.centerLat],
      },
    }));

    return {
      line: { type: 'FeatureCollection', features: lineFeatures },
      stops: { type: 'FeatureCollection', features: stopFeatures },
    };
  }, [routeMode, hallTransferResult, routeResult]);

  // Filtered queue GeoJSON (empty when showQueues is OFF)
  const queueGeo = useMemo(() => {
    const empty = { type: 'FeatureCollection' as const, features: [] };
    if (!showQueues) {
      return {
        areas: empty,
        mainFlows: empty,
        altFlows: empty,
        extensionFlows: empty,
        watermarkFlows: empty,
        watermarkTips: empty,
        wristbandZones: empty,
        labels: empty,
      };
    }
    const matchCat = (cat: string | undefined) =>
      activeQueueMode === 'all' || cat === activeQueueMode;
    return {
      areas: {
        type: 'FeatureCollection' as const,
        features: C109_QUEUE_DATASET.areas.features.filter((f) =>
          matchCat(f.properties?.category)
        ),
      },
      mainFlows: {
        type: 'FeatureCollection' as const,
        features: C109_QUEUE_DATASET.mainFlows.features.filter((f) =>
          matchCat(f.properties?.category)
        ),
      },
      altFlows: {
        type: 'FeatureCollection' as const,
        features: C109_QUEUE_DATASET.altFlows.features.filter((f) =>
          matchCat(f.properties?.category)
        ),
      },
      extensionFlows: {
        type: 'FeatureCollection' as const,
        features: C109_QUEUE_DATASET.extensionFlows.features.filter((f) =>
          matchCat(f.properties?.category)
        ),
      },
      watermarkFlows: {
        type: 'FeatureCollection' as const,
        features: C109_QUEUE_DATASET.watermarkFlows.features.filter((f) =>
          matchCat(f.properties?.category)
        ),
      },
      watermarkTips: {
        type: 'FeatureCollection' as const,
        features: C109_QUEUE_DATASET.watermarkTips.features.filter((f) =>
          matchCat(f.properties?.category)
        ),
      },
      wristbandZones: {
        type: 'FeatureCollection' as const,
        features: C109_QUEUE_DATASET.wristbandZones.features.filter((f) =>
          matchCat(f.properties?.category)
        ),
      },
      labels: {
        type: 'FeatureCollection' as const,
        features: C109_QUEUE_DATASET.labels.features.filter((f) =>
          matchCat(f.properties?.category)
        ),
      },
    };
  }, [showQueues, activeQueueMode]);

  // Optional cosplay area & changing room GeoJSON (OFF by default)
  const cosplayGeo = useMemo(() => {
    const empty = { type: 'FeatureCollection' as const, features: [] };
    if (!showCosplay) {
      return { areas: empty, labels: empty };
    }
    return {
      areas: C109_COSPLAY_DATASET.areas,
      labels: C109_COSPLAY_DATASET.labels,
    };
  }, [showCosplay]);

  // Keep latest data in refs for click handler
  const latestRef = useRef({
    favBySpaceKey,
    west1Geo,
    selectSpace,
    showQueues,
    setSelectedQueueCategory,
    showCosplay,
    setSelectedCosplayId,
  });
  latestRef.current = {
    favBySpaceKey,
    west1Geo,
    selectSpace,
    showQueues,
    setSelectedQueueCategory,
    showCosplay,
    setSelectedCosplayId,
  };

  // Helper to attach all custom sources & layers after style load
  const attachOverlayLayers = (map: maplibregl.Map) => {
    const emptyFC = { type: 'FeatureCollection' as const, features: [] };

    if (!map.getSource('hall-bounds')) {
      map.addSource('hall-bounds', { type: 'geojson', data: emptyFC, buffer: 32, tolerance: 0.5 });
    }
    if (!map.getSource('spaces')) {
      map.addSource('spaces', {
        type: 'geojson',
        data: emptyFC,
        buffer: 32,
        tolerance: 0.5,
        maxzoom: 19,
      });
    }
    if (!map.getSource('block-labels')) {
      map.addSource('block-labels', { type: 'geojson', data: emptyFC, buffer: 32, tolerance: 0.5 });
    }
    if (!map.getSource('route-line')) {
      map.addSource('route-line', { type: 'geojson', data: emptyFC });
    }
    if (!map.getSource('route-stops')) {
      map.addSource('route-stops', { type: 'geojson', data: emptyFC });
    }
    if (!map.getSource('favorite-pins')) {
      map.addSource('favorite-pins', { type: 'geojson', data: emptyFC });
    }
    if (!map.getSource('queue-areas')) {
      map.addSource('queue-areas', { type: 'geojson', data: emptyFC });
    }
    if (!map.getSource('queue-flows-main')) {
      map.addSource('queue-flows-main', { type: 'geojson', data: emptyFC });
    }
    if (!map.getSource('queue-flows-alt')) {
      map.addSource('queue-flows-alt', { type: 'geojson', data: emptyFC });
    }
    if (!map.getSource('queue-flows-ext')) {
      map.addSource('queue-flows-ext', { type: 'geojson', data: emptyFC });
    }
    if (!map.getSource('queue-flows-wm')) {
      map.addSource('queue-flows-wm', { type: 'geojson', data: emptyFC });
    }
    if (!map.getSource('queue-flows-wm-tips')) {
      map.addSource('queue-flows-wm-tips', { type: 'geojson', data: emptyFC });
    }
    if (!map.getSource('queue-wristband-zones')) {
      map.addSource('queue-wristband-zones', { type: 'geojson', data: emptyFC });
    }
    if (!map.getSource('queue-labels')) {
      map.addSource('queue-labels', { type: 'geojson', data: emptyFC });
    }
    if (!map.getSource('cosplay-areas')) {
      map.addSource('cosplay-areas', { type: 'geojson', data: emptyFC });
    }
    if (!map.getSource('cosplay-labels')) {
      map.addSource('cosplay-labels', { type: 'geojson', data: emptyFC });
    }

    if (!map.getLayer('hall-bounds-fill')) {
      map.addLayer({
        id: 'hall-bounds-fill',
        type: 'fill',
        source: 'hall-bounds',
        paint: {
          'fill-color': [
            'case',
            ['boolean', ['get', 'active'], false],
            isLight ? '#e2e8f0' : '#0f172a',
            isLight ? '#cbd5e1' : '#1e293b',
          ],
          'fill-opacity': ['case', ['boolean', ['get', 'active'], false], isLight ? 0.94 : 0.88, 0.5],
        },
      });
    }

    if (!map.getLayer('hall-bounds-line')) {
      map.addLayer({
        id: 'hall-bounds-line',
        type: 'line',
        source: 'hall-bounds',
        paint: {
          'line-color': [
            'case',
            ['boolean', ['get', 'active'], false],
            isLight ? '#0284c7' : '#38bdf8',
            '#64748b',
          ],
          'line-width': ['case', ['boolean', ['get', 'active'], false], 2.5, 1.2],
          'line-dasharray': [2, 1],
        },
      });
    }

    if (!map.getLayer('spaces-fill')) {
      map.addLayer({
        id: 'spaces-fill',
        type: 'fill',
        source: 'spaces',
        minzoom: 16.2,
        paint: {
          'fill-color': ['get', 'fillColor'],
          'fill-opacity': [
            'case',
            ['boolean', ['get', 'isSelected'], false],
            0.98,
            ['boolean', ['get', 'hasFav'], false],
            0.9,
            0.78,
          ],
        },
      });
    }

    if (!map.getLayer('spaces-outline')) {
      map.addLayer({
        id: 'spaces-outline',
        type: 'line',
        source: 'spaces',
        minzoom: 16.5,
        paint: {
          'line-color': [
            'case',
            ['boolean', ['get', 'isSelected'], false],
            isLight ? '#0f172a' : '#ffffff',
            ['boolean', ['get', 'isOrigin'], false],
            isLight ? '#059669' : '#34d399',
            ['boolean', ['get', 'isPriority'], false],
            isLight ? '#b45309' : '#fde047',
            ['boolean', ['get', 'hasFav'], false],
            isLight ? '#0f172a' : '#f8fafc',
            isLight ? '#64748b' : '#475569',
          ],
          'line-width': [
            'case',
            ['boolean', ['get', 'isSelected'], false],
            3.2,
            ['boolean', ['get', 'isPriority'], false],
            2.2,
            ['boolean', ['get', 'hasFav'], false],
            1.6,
            0.6,
          ],
        },
      });
    }

    if (!map.getLayer('route-line-layer')) {
      map.addLayer({
        id: 'route-line-layer',
        type: 'line',
        source: 'route-line',
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': [
            'case',
            ['==', ['get', 'status'], 'visited'],
            isLight ? '#2563eb' : '#38bdf8',
            isLight ? '#dc2626' : '#f87171',
          ],
          'line-width': [
            'case',
            ['==', ['get', 'status'], 'visited'],
            3.2,
            3.8,
          ],
          'line-opacity': [
            'case',
            ['==', ['get', 'status'], 'visited'],
            0.78,
            0.94,
          ],
          'line-dasharray': [1.5, 1.2],
        },
      });
    }

    // Large tap-friendly favorite badge circles
    if (!map.getLayer('favorite-pins-halo')) {
      map.addLayer({
        id: 'favorite-pins-halo',
        type: 'circle',
        source: 'favorite-pins',
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            15, 10,
            18, 15,
            20, 18,
          ],
          'circle-color': [
            'case',
            ['boolean', ['get', 'isSelected'], false],
            '#38bdf8',
            ['boolean', ['get', 'isOrigin'], false],
            '#10b981',
            ['boolean', ['get', 'isPriority'], false],
            '#facc15',
            '#ffffff',
          ],
          'circle-opacity': [
            'case',
            ['boolean', ['get', 'isSelected'], false],
            0.55,
            ['boolean', ['get', 'isPriority'], false],
            0.35,
            0.16,
          ],
        },
      });
    }

    if (!map.getLayer('favorite-pins-circle')) {
      map.addLayer({
        id: 'favorite-pins-circle',
        type: 'circle',
        source: 'favorite-pins',
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            15, 6.5,
            18, 10.5,
            20, 12.5,
          ],
          'circle-color': ['get', 'color'],
          'circle-stroke-width': [
            'case',
            ['boolean', ['get', 'isSelected'], false],
            3,
            ['boolean', ['get', 'isOrigin'], false],
            2.8,
            ['boolean', ['get', 'isPriority'], false],
            2.4,
            1.6,
          ],
          'circle-stroke-color': [
            'case',
            ['boolean', ['get', 'isOrigin'], false],
            '#34d399',
            ['boolean', ['get', 'isPriority'], false],
            '#fde047',
            '#ffffff',
          ],
        },
      });
    }

    if (!map.getLayer('route-stops-circle')) {
      map.addLayer({
        id: 'route-stops-circle',
        type: 'circle',
        source: 'route-stops',
        paint: {
          'circle-radius': 9,
          'circle-color': [
            'case',
            ['boolean', ['get', 'isVisited'], false],
            '#2563eb',
            ['boolean', ['get', 'isOrigin'], false],
            '#10b981',
            '#dc2626',
          ],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
          'circle-translate': [11, -11],
        },
      });
    }

    // Offline-safe Canvas2D sprite symbol layers (works 100% in airplane mode with Japanese fonts)
    if (!map.getLayer('block-labels-text')) {
      map.addLayer({
        id: 'block-labels-text',
        type: 'symbol',
        source: 'block-labels',
        minzoom: 16.2,
        layout: {
          'icon-image': ['concat', `lbl-block-${theme}:`, ['get', 'label']],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 16.2, 0.72, 18.5, 1.0, 20, 1.15],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      });
    }

    if (!map.getLayer('spaces-label')) {
      map.addLayer({
        id: 'spaces-label',
        type: 'symbol',
        source: 'spaces',
        minzoom: 18.3,
        layout: {
          'icon-image': ['concat', `lbl-space-${theme}:`, ['get', 'numLabel']],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 18.3, 0.45, 19.2, 0.72, 20.0, 1.0, 21.2, 1.35],
          'icon-padding': 0,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      });
    }

    if (!map.getLayer('favorite-pins-label')) {
      map.addLayer({
        id: 'favorite-pins-label',
        type: 'symbol',
        source: 'favorite-pins',
        layout: {
          'icon-image': ['concat', 'lbl-pin:', ['get', 'badgeText']],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 15, 0.75, 18, 1.0, 20, 1.15],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      });
    }

    if (!map.getLayer('favorite-name-label')) {
      map.addLayer({
        id: 'favorite-name-label',
        type: 'symbol',
        source: 'favorite-pins',
        minzoom: 17.6,
        layout: {
          'icon-image': ['concat', `lbl-favname-${theme}:`, ['get', 'label'], ' ', ['get', 'circleName']],
          'icon-anchor': 'top',
          'icon-offset': [0, 14],
          'icon-allow-overlap': false,
        },
      });
    }

    if (!map.getLayer('route-stops-label')) {
      map.addLayer({
        id: 'route-stops-label',
        type: 'symbol',
        source: 'route-stops',
        layout: {
          'icon-image': ['concat', 'lbl-stop:', ['get', 'order']],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: {
          'icon-translate': [11, -11],
        },
      });
    }

    // Queue & detour layers (dimmed automatically at high indoor zoom so circle spaces stay clear)
    if (!map.getLayer('queue-areas-fill')) {
      map.addLayer({
        id: 'queue-areas-fill',
        type: 'fill',
        source: 'queue-areas',
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.30, 18.0, 0.08],
        },
      });
    }
    if (!map.getLayer('queue-areas-outline')) {
      map.addLayer({
        id: 'queue-areas-outline',
        type: 'line',
        source: 'queue-areas',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 2.5,
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.9, 18.0, 0.25],
          'line-dasharray': [2, 1.5],
        },
      });
    }
    if (!map.getLayer('queue-flows-ext-line')) {
      map.addLayer({
        id: 'queue-flows-ext-line',
        type: 'line',
        source: 'queue-flows-ext',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 3.2,
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.72, 18.0, 0.18],
          'line-dasharray': [2.2, 1.8],
        },
      });
    }
    if (!map.getLayer('queue-flows-ext-arrows')) {
      map.addLayer({
        id: 'queue-flows-ext-arrows',
        type: 'symbol',
        source: 'queue-flows-ext',
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 75,
          'icon-image': ['concat', 'queue-arrow:', ['get', 'color']],
          'icon-size': 0.72,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'icon-rotation-alignment': 'map',
        },
        paint: {
          'icon-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.72, 18.0, 0.18],
        },
      });
    }
    if (!map.getLayer('queue-flows-alt-line')) {
      map.addLayer({
        id: 'queue-flows-alt-line',
        type: 'line',
        source: 'queue-flows-alt',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 2.6,
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.78, 18.0, 0.2],
          'line-dasharray': [1.5, 1.5],
        },
      });
    }
    if (!map.getLayer('queue-flows-main-line')) {
      map.addLayer({
        id: 'queue-flows-main-line',
        type: 'line',
        source: 'queue-flows-main',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 4.2,
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.92, 18.0, 0.22],
        },
      });
    }
    if (!map.getLayer('queue-flows-main-arrows')) {
      map.addLayer({
        id: 'queue-flows-main-arrows',
        type: 'symbol',
        source: 'queue-flows-main',
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 55,
          'icon-image': ['concat', 'queue-arrow:', ['get', 'color']],
          'icon-size': 0.85,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'icon-rotation-alignment': 'map',
        },
        paint: {
          'icon-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.95, 18.0, 0.22],
        },
      });
    }
    if (!map.getLayer('queue-wristband-glow')) {
      map.addLayer({
        id: 'queue-wristband-glow',
        type: 'line',
        source: 'queue-wristband-zones',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#eab308',
          'line-width': ['interpolate', ['exponential', 2], ['zoom'], 14.0, 6, 15.5, 16, 16.5, 30, 18.0, 38],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.36, 18.2, 0.14],
        },
      });
    }
    if (!map.getLayer('queue-flows-wm-line')) {
      map.addLayer({
        id: 'queue-flows-wm-line',
        type: 'line',
        source: 'queue-flows-wm',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['interpolate', ['exponential', 2], ['zoom'], 14.0, 4, 15.5, 10, 16.5, 20, 18.0, 26],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.34, 18.2, 0.14],
        },
      });
    }
    if (!map.getLayer('queue-flows-wm-arrows')) {
      map.addLayer({
        id: 'queue-flows-wm-arrows',
        type: 'symbol',
        source: 'queue-flows-wm',
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 72,
          'icon-image': ['concat', 'queue-wm-arrow:', ['get', 'color']],
          'icon-size': ['interpolate', ['exponential', 2], ['zoom'], 14.0, 0.22, 15.5, 0.45, 16.5, 0.85, 18.0, 1.05],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'icon-rotation-alignment': 'map',
        },
        paint: {
          'icon-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.45, 18.2, 0.16],
        },
      });
    }
    if (!map.getLayer('queue-flows-wm-tip-arrows')) {
      map.addLayer({
        id: 'queue-flows-wm-tip-arrows',
        type: 'symbol',
        source: 'queue-flows-wm-tips',
        layout: {
          'icon-image': ['concat', 'queue-wm-arrow:', ['get', 'color']],
          'icon-size': ['interpolate', ['exponential', 2], ['zoom'], 14.0, 0.28, 15.5, 0.72, 16.5, 1.48, 18.0, 1.95],
          'icon-rotate': ['get', 'rotate'],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: {
          'icon-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.85, 18.2, 0.32],
        },
      });
    }
    if (!map.getLayer('queue-labels-layer')) {
      map.addLayer({
        id: 'queue-labels-layer',
        type: 'symbol',
        source: 'queue-labels',
        layout: {
          'icon-image': ['concat', `lbl-queue-${theme}:`, ['get', 'color'], '|', ['get', 'kind'], '|', ['get', 'text']],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.82, 16, 1.0],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: {
          'icon-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 1.0, 18.0, 0.25],
        },
      });
    }

    // Optional Cosplay Area & Changing Room layers (auto-dimmed when zoomed deep into circle halls)
    if (!map.getLayer('cosplay-areas-fill')) {
      map.addLayer({
        id: 'cosplay-areas-fill',
        type: 'fill',
        source: 'cosplay-areas',
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.26, 18.0, 0.07],
        },
      });
    }
    if (!map.getLayer('cosplay-areas-outline')) {
      map.addLayer({
        id: 'cosplay-areas-outline',
        type: 'line',
        source: 'cosplay-areas',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 2.4,
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 0.9, 18.0, 0.24],
          'line-dasharray': [2, 1.2],
        },
      });
    }
    if (!map.getLayer('cosplay-labels-layer')) {
      map.addLayer({
        id: 'cosplay-labels-layer',
        type: 'symbol',
        source: 'cosplay-labels',
        layout: {
          'icon-image': ['concat', `lbl-cosplay-${theme}:`, ['get', 'color'], '|', ['get', 'kind'], '|', ['get', 'text']],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.82, 16, 1.0],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: {
          'icon-opacity': ['interpolate', ['linear'], ['zoom'], 16.8, 1.0, 18.0, 0.25],
        },
      });
    }
  };

  // Initialize MapLibre instance (re-initializes cleanly when basemapMode or theme changes, preserving camera)
  useEffect(() => {
    if (!containerRef.current) return;

    const initialStyle =
      basemapMode === 'offline'
        ? theme === 'light'
          ? OFFLINE_LIGHT_STYLE
          : OFFLINE_DARK_STYLE
        : theme === 'light'
          ? OPENFREEMAP_LIGHT_STYLE
          : OPENFREEMAP_DARK_STYLE;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: initialStyle,
      center: cameraRef.current?.center ?? west1Geo.centerLngLat,
      zoom: cameraRef.current?.zoom ?? 18.1,
      bearing: targetBearing,
      pitch: 0,
      maxZoom: 21.5,
      minZoom: 14,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: false,
    });
    map.touchZoomRotate.disableRotation();
    registerOfflineCanvasSprites(map);

    mapRef.current = map;

    let styleLoaded = false;
    let styleTimeoutId: number | null = null;

    const triggerOfflineFallback = () => {
      if (styleLoaded || basemapMode !== 'osm') return;
      if (styleTimeoutId !== null) {
        window.clearTimeout(styleTimeoutId);
        styleTimeoutId = null;
      }
      setStyleError(true);
      setBasemapMode('offline');
    };

    if (basemapMode === 'osm') {
      // Auto-fallback within 2.8s on congested venue networks ("fake online" state)
      styleTimeoutId = window.setTimeout(triggerOfflineFallback, 2800);
    }

    const onStyleLoad = () => {
      styleLoaded = true;
      if (styleTimeoutId !== null) {
        window.clearTimeout(styleTimeoutId);
        styleTimeoutId = null;
      }
      if (basemapMode === 'osm') {
        setStyleError(false);
      }
      preloadOfflineSprites(map, theme);
      attachOverlayLayers(map);
      setMapReady(true);
    };

    map.on('style.load', onStyleLoad);
    map.on('moveend', () => {
      const c = map.getCenter();
      cameraRef.current = { center: [c.lng, c.lat], zoom: map.getZoom() };
    });

    map.on('error', () => {
      // If remote basemap fails before style load (offline or congested venue), fall back cleanly
      if (basemapMode === 'osm' && (!navigator.onLine || !styleLoaded)) {
        triggerOfflineFallback();
      }
    });

    // Smart Tap Handler: 44x44px hit box + favorite-priority smart snap + queue detail sheet
    map.on('click', (e) => {
      const {
        favBySpaceKey: favMap,
        west1Geo: geo,
        selectSpace: doSelect,
        showQueues: queuesVisible,
        setSelectedQueueCategory: openQueueSheet,
        showCosplay: cosplayVisible,
        setSelectedCosplayId: openCosplaySheet,
      } = latestRef.current;

      const hitBbox: [maplibregl.PointLike, maplibregl.PointLike] = [
        [e.point.x - HIT_RADIUS_PX, e.point.y - HIT_RADIUS_PX],
        [e.point.x + HIT_RADIUS_PX, e.point.y + HIT_RADIUS_PX],
      ];

      const queryLayers = ['favorite-pins-circle', 'spaces-fill'].filter((id) =>
        Boolean(map.getLayer(id))
      );
      const hitFeatures = queryLayers.length > 0
        ? map.queryRenderedFeatures(hitBbox, { layers: queryLayers })
        : [];

      const distPx = (spaceKey: string): number => {
        const meta = geo.spaceIndex.get(spaceKey);
        if (!meta) return Infinity;
        const projected = map.project([meta.centerLng, meta.centerLat]);
        return Math.hypot(projected.x - e.point.x, projected.y - e.point.y);
      };

      const candidateKeys = new Set<string>();
      for (const f of hitFeatures) {
        const key = f.properties?.spaceKey;
        if (typeof key === 'string' && key) candidateKeys.add(key);
      }

      if (candidateKeys.size === 0) {
        if (cosplayVisible) {
          const cosplayLayers = ['cosplay-labels-layer', 'cosplay-areas-fill'].filter((id) =>
            Boolean(map.getLayer(id))
          );
          const cHits = cosplayLayers.length > 0
            ? map.queryRenderedFeatures(hitBbox, { layers: cosplayLayers })
            : [];
          const cId = cHits[0]?.properties?.id as string | undefined;
          if (cId) {
            openCosplaySheet(cId);
            return;
          }
        }
        if (queuesVisible) {
          const queueQueryLayers = [
            'queue-labels-layer',
            'queue-flows-main-line',
            'queue-flows-alt-line',
            'queue-flows-ext-line',
            'queue-areas-fill',
          ].filter((id) => Boolean(map.getLayer(id)));
          const qHits = queueQueryLayers.length > 0
            ? map.queryRenderedFeatures(hitBbox, { layers: queueQueryLayers })
            : [];
          const qCat = qHits[0]?.properties?.category as QueueCategoryId | undefined;
          if (qCat) {
            openQueueSheet(qCat);
            return;
          }
        }
        doSelect(null, []);
        openQueueSheet(null);
        openCosplaySheet(null);
        return;
      }

      openQueueSheet(null);
      openCosplaySheet(null);

      // Separate favorites vs normal spaces in the 44x44px hit box
      const hitFavs: string[] = [];
      const hitOthers: string[] = [];
      for (const key of candidateKeys) {
        if (favMap.has(key)) {
          hitFavs.push(key);
        } else {
          hitOthers.push(key);
        }
      }

      hitFavs.sort((a, b) => distPx(a) - distPx(b));
      hitOthers.sort((a, b) => distPx(a) - distPx(b));

      // Favorite-priority smart snap!
      const chosenKey = hitFavs.length > 0 ? hitFavs[0] : hitOthers[0];

      // Gather nearby favorites within wider radius for quick-switch chips in bottom sheet
      const nearbyFavs: { key: string; dist: number }[] = [];
      for (const favKey of favMap.keys()) {
        if (favKey === chosenKey) continue;
        const d = distPx(favKey);
        if (d <= NEARBY_FAV_RADIUS_PX) {
          nearbyFavs.push({ key: favKey, dist: d });
        }
      }
      nearbyFavs.sort((a, b) => a.dist - b.dist);

      const nearbyKeys = [
        chosenKey,
        ...nearbyFavs.slice(0, 6).map((x) => x.key),
        ...hitOthers.filter((k) => k !== chosenKey).slice(0, 2),
      ];

      const favCircles = favMap.get(chosenKey);
      doSelect(chosenKey, nearbyKeys, favCircles?.[0]?.id ?? null);
    });

    return () => {
      if (styleTimeoutId !== null) {
        window.clearTimeout(styleTimeoutId);
        styleTimeoutId = null;
      }
      setMapReady(false);
      map.remove();
      mapRef.current = null;
    };
    // Re-create only when basemapMode or theme changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basemapMode, theme]);

  // Sync GeoJSON sources whenever data or calibration updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const setData = (id: string, data: GeoJSON.GeoJSON) => {
      const src = map.getSource(id) as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData(data);
    };

    setData('hall-bounds', west1Geo.hallBounds);
    setData('block-labels', west1Geo.blockLabels);
    setData('spaces', enrichedSpacesGeo);
    setData('favorite-pins', favoritePinsGeo);
    setData('route-line', routeGeo.line);
    setData('route-stops', routeGeo.stops);
    setData('queue-areas', queueGeo.areas);
    setData('queue-flows-main', queueGeo.mainFlows);
    setData('queue-flows-alt', queueGeo.altFlows);
    setData('queue-flows-ext', queueGeo.extensionFlows);
    setData('queue-flows-wm', queueGeo.watermarkFlows);
    setData('queue-flows-wm-tips', queueGeo.watermarkTips);
    setData('queue-wristband-zones', queueGeo.wristbandZones);
    setData('queue-labels', queueGeo.labels);
    setData('cosplay-areas', cosplayGeo.areas);
    setData('cosplay-labels', cosplayGeo.labels);
  }, [mapReady, west1Geo, enrichedSpacesGeo, favoritePinsGeo, routeGeo, queueGeo, cosplayGeo]);

  // Smoothly rotate when orientationMode (North-up <-> South-up) changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.easeTo({ bearing: targetBearing, pitch: 0, duration: 350 });
  }, [mapReady, targetBearing]);

  // Handle focus requests (from search or list drawer)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusRequest) return;
    const meta = west1Geo.spaceIndex.get(focusRequest.spaceKey);
    if (!meta) return;

    map.flyTo({
      center: [meta.centerLng, meta.centerLat],
      zoom: Math.max(map.getZoom(), 19.2),
      bearing: targetBearing,
      duration: 500,
    });
  }, [focusRequest, west1Geo.spaceIndex, targetBearing]);

  const focusHall = (
    hall: 'west1' | 'west2' | 'south1' | 'south2' | 'east1' | 'east2' | 'east3' | 'east7' | 'all'
  ) => {
    const map = mapRef.current;
    if (!map) return;
    const center: [number, number] =
      hall === 'west1'
        ? west1Geo.centerLngLat
        : hall === 'west2'
          ? west1Geo.west2CenterLngLat
          : hall === 'south1'
            ? west1Geo.south1CenterLngLat
            : hall === 'south2'
              ? west1Geo.south2CenterLngLat
              : hall === 'east1'
                ? west1Geo.east1CenterLngLat
                : hall === 'east2'
                  ? west1Geo.east2CenterLngLat
                  : hall === 'east3'
                    ? west1Geo.east3CenterLngLat
                    : hall === 'east7'
                      ? west1Geo.east7CenterLngLat
                      : [
                          (west1Geo.west12CenterLngLat[0] + west1Geo.east13CenterLngLat[0]) / 2,
                          (west1Geo.south12CenterLngLat[1] + west1Geo.east7CenterLngLat[1]) / 2,
                        ];
    const zoom = hall === 'all' ? 15.3 : 17.9;
    map.flyTo({
      center,
      zoom,
      bearing: targetBearing,
      pitch: 0,
      duration: 450,
    });
  };

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />

      {/* Subtle 4-direction watermark overlay (safe-area aware, legible on both light OSM & dark offline) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 select-none overflow-hidden"
      >
        <div
          className="absolute left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-slate-950/55 border border-slate-700/40 text-[11px] font-bold tracking-[0.2em] text-slate-100/80 backdrop-blur-[2px] whitespace-nowrap"
          style={{ top: 'calc(env(safe-area-inset-top, 0px) + 104px)' }}
        >
          {orientationMode === 'north'
            ? '▲ 北 NORTH（駅側）'
            : orientationMode === 'south'
              ? '▲ 南 SOUTH（海側）'
              : '▲ 東 EAST（南ホール奥側）'}
        </div>
        <div
          className="absolute left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-slate-950/50 border border-slate-700/35 text-[11px] font-bold tracking-[0.2em] text-slate-200/70 backdrop-blur-[2px] whitespace-nowrap"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' }}
        >
          {orientationMode === 'north'
            ? '▼ 南 SOUTH（海側）'
            : orientationMode === 'south'
              ? '▼ 北 NORTH（駅側）'
              : '▼ 西 WEST（南コンコース側）'}
        </div>
        <div className="absolute left-1.5 top-1/2 -translate-y-1/2 px-1 py-2 rounded-full bg-slate-950/50 border border-slate-700/35 text-[11px] font-bold tracking-widest text-slate-200/75 backdrop-blur-[2px] [writing-mode:vertical-rl]">
          {orientationMode === 'north'
            ? '西 WEST'
            : orientationMode === 'south'
              ? '東 EAST'
              : '北 NORTH'}
        </div>
        <div className="absolute right-1.5 top-1/2 -translate-y-1/2 px-1 py-2 rounded-full bg-slate-950/50 border border-slate-700/35 text-[11px] font-bold tracking-widest text-slate-200/75 backdrop-blur-[2px] [writing-mode:vertical-rl]">
          {orientationMode === 'north'
            ? '東 EAST'
            : orientationMode === 'south'
              ? '西 WEST'
              : '南 SOUTH'}
        </div>
      </div>

      {/* Right-side floating map controls with triangle collapse handle (available in Destination Mode too) */}
      <div
        className="fixed right-0 z-30 flex items-center pointer-events-none"
        style={{
          top: showDestinationMode
            ? 'calc(env(safe-area-inset-top, 0px) + 188px)'
            : 'calc(env(safe-area-inset-top, 0px) + 104px)',
        }}
      >
        {/* Triangle tab to tuck/expand the right-side menu */}
        <button
          type="button"
          onClick={() => setRightMenuCollapsed((v) => !v)}
          aria-label={rightMenuCollapsed ? '右メニューを開く' : '右メニューを右端にたたむ'}
          title={rightMenuCollapsed ? '右メニューを開く' : '右メニューを右端にたたむ'}
          className="pointer-events-auto min-w-[44px] min-h-[52px] flex items-center justify-end pr-0 active:scale-95"
        >
          <span
            className={`w-7 h-12 flex items-center justify-center rounded-l-lg border border-r-0 shadow-md backdrop-blur ${
              isLight
                ? 'bg-white/95 border-[#1b365d]/60 text-[#1b365d]'
                : 'bg-slate-900/92 border-slate-600 text-slate-100'
            }`}
          >
            <svg viewBox="0 0 12 18" className="w-3 h-4 fill-current" aria-hidden="true">
              {rightMenuCollapsed ? (
                <polygon points="10,1 2,9 10,17" />
              ) : (
                <polygon points="2,1 10,9 2,17" />
              )}
            </svg>
          </span>
        </button>

        <div
          className={`flex flex-col gap-2 transition-all duration-200 ease-out overflow-y-auto overflow-x-hidden ${
            showDestinationMode
              ? 'max-h-[calc(100dvh-env(safe-area-inset-top,0px)-280px)]'
              : 'max-h-[calc(100dvh-env(safe-area-inset-top,0px)-130px)]'
          } ${
            rightMenuCollapsed
              ? 'max-w-0 opacity-0 pr-0 pointer-events-none'
              : 'max-w-[140px] opacity-100 pl-1 pr-3 pointer-events-auto'
          }`}
        >
        <button
          type="button"
          onClick={toggleOrientationMode}
          className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold shadow-lg backdrop-blur active:scale-95 ${
            orientationMode === 'south'
              ? 'bg-indigo-600/90 border-indigo-400 text-white'
              : orientationMode === 'south_official'
                ? 'bg-teal-600/90 border-teal-400 text-white'
                : 'bg-slate-900/90 border-slate-700/80 text-slate-100'
          }`}
          title="北上 (N↑) / 南上 (S↑) / 南横 (東↑) を切替"
        >
          <Compass
            className={`w-4 h-4 transition-transform ${
              orientationMode === 'south'
                ? 'rotate-180 text-amber-300'
                : orientationMode === 'south_official'
                  ? 'rotate-90 text-teal-200'
                  : 'text-sky-400'
            }`}
          />
          <span>
            {orientationMode === 'north'
              ? '北上 (N↑)'
              : orientationMode === 'south'
                ? '南上 (S↑)'
                : '南横 (東↑)'}
          </span>
        </button>

        <div className="flex flex-col gap-1 rounded-xl bg-slate-900/90 border border-slate-700/80 p-1 shadow-lg backdrop-blur">
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => focusHall('west1')}
              className="flex-1 px-2 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-100 text-xs font-bold active:scale-95"
              title="西1ホールへ移動"
            >
              西1
            </button>
            <button
              type="button"
              onClick={() => focusHall('west2')}
              className="flex-1 px-2 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-100 text-xs font-bold active:scale-95"
              title="西2ホールへ移動"
            >
              西2
            </button>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => focusHall('south1')}
              className="flex-1 px-2 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-sky-200 text-xs font-bold active:scale-95"
              title="南1ホールへ移動"
            >
              南1
            </button>
            <button
              type="button"
              onClick={() => focusHall('south2')}
              className="flex-1 px-2 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-sky-200 text-xs font-bold active:scale-95"
              title="南2ホールへ移動"
            >
              南2
            </button>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => focusHall('east1')}
              className="flex-1 px-1.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-emerald-200 text-[11px] font-bold active:scale-95"
              title="東1ホールへ移動"
            >
              東1
            </button>
            <button
              type="button"
              onClick={() => focusHall('east2')}
              className="flex-1 px-1.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-emerald-200 text-[11px] font-bold active:scale-95"
              title="東2ホールへ移動"
            >
              東2
            </button>
            <button
              type="button"
              onClick={() => focusHall('east3')}
              className="flex-1 px-1.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-emerald-200 text-[11px] font-bold active:scale-95"
              title="東3ホールへ移動"
            >
              東3
            </button>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => focusHall('east7')}
              className="flex-1 px-2 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-emerald-300 text-[11px] font-bold active:scale-95"
              title="東7ホールへ移動"
            >
              東7
            </button>
            <button
              type="button"
              onClick={() => focusHall('all')}
              className="flex-1 px-2 py-1 rounded-lg bg-slate-800/60 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold active:scale-95"
              title="全ホール（西・南・東）を表示"
            >
              全会場
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowDestinationMode(!showDestinationMode)}
          className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold shadow-lg backdrop-blur active:scale-95 ${
            showDestinationMode
              ? 'bg-[#d95f02] border-[#d95f02] text-white'
              : 'bg-slate-900/90 border-slate-700/80 text-slate-200'
          }`}
          title="今向かう席番と次の席番を大きく表示"
        >
          <Navigation className="w-4 h-4" />
          <span>目的地</span>
        </button>

        <button
          type="button"
          onClick={() => {
            const next = !showRoute;
            setShowRoute(next);
            if (next && !showDestinationMode) setLeftMenuCollapsed(false);
          }}
          className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold shadow-lg backdrop-blur active:scale-95 ${
            showRoute
              ? 'bg-sky-600/90 border-sky-400 text-white'
              : 'bg-slate-900/90 border-slate-700/80 text-slate-200'
          }`}
          title="巡回ルート表示切替"
        >
          <RouteIcon className="w-4 h-4" />
          <span>ルート</span>
        </button>

        <button
          type="button"
          onClick={() => {
            const next = !showQueues;
            setShowQueues(next);
            if (next && mapRef.current && mapRef.current.getZoom() > 15.5) {
              mapRef.current.flyTo({
                center: [139.7920, 35.6318],
                zoom: 14.5,
                bearing: targetBearing,
                duration: 500,
              });
            }
          }}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold shadow-lg backdrop-blur active:scale-95 ${
            showQueues
              ? 'bg-orange-600/90 border-orange-400 text-white'
              : 'bg-slate-900/90 border-slate-700/80 text-slate-200'
          }`}
          title="待機列・迂回コース表示切替"
        >
          <Users className="w-4 h-4" />
          <span>待機列</span>
        </button>

        <button
          type="button"
          onClick={() => {
            const next = !showCosplay;
            setShowCosplay(next);
            if (next && mapRef.current && mapRef.current.getZoom() > 16.0) {
              mapRef.current.flyTo({
                center: [139.7945, 35.6305],
                zoom: 15.2,
                bearing: targetBearing,
                duration: 500,
              });
            }
          }}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold shadow-lg backdrop-blur active:scale-95 ${
            showCosplay
              ? 'bg-pink-600/90 border-pink-400 text-white'
              : 'bg-slate-900/90 border-slate-700/80 text-slate-200'
          }`}
          title="コスプレエリア・更衣室表示切替（任意レイヤー）"
        >
          <Camera className="w-4 h-4" />
          <span>コスプレ</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold shadow-lg backdrop-blur active:scale-95 ${
            isLight
              ? 'bg-white/92 border-slate-300 text-slate-800'
              : 'bg-slate-900/90 border-slate-700/80 text-slate-100'
          }`}
          title="ダーク / ライトテーマ切替"
        >
          {isLight ? (
            <>
              <Sun className="w-4 h-4 text-amber-500" />
              <span>ライト</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-indigo-300" />
              <span>ダーク</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            const nextMode = basemapMode === 'osm' ? 'offline' : 'osm';
            if (nextMode === 'osm') setStyleError(false);
            setBasemapMode(nextMode);
          }}
          className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold shadow-lg backdrop-blur active:scale-95 ${
            basemapMode === 'offline'
              ? 'bg-amber-600/90 border-amber-400 text-white'
              : 'bg-slate-900/90 border-slate-700/80 text-slate-200'
          }`}
          title="実地図 / オフライン白地図モード切替"
        >
          {basemapMode === 'offline' ? (
            <>
              <WifiOff className="w-4 h-4" />
              <span>オフライン</span>
            </>
          ) : (
            <>
              <Wifi className="w-4 h-4 text-emerald-400" />
              <span>実地図</span>
            </>
          )}
        </button>
        </div>
      </div>

      {/* Left-side floating info stack with triangle collapse handle (shown only when a left card is active) */}
      {hasLeftMenu && (
      <div
        className="fixed left-0 z-20 flex items-center pointer-events-none"
        style={{
          top: showDestinationMode
            ? 'calc(env(safe-area-inset-top, 0px) + 188px)'
            : 'calc(env(safe-area-inset-top, 0px) + 104px)',
        }}
      >
        <div
          className={`flex flex-col gap-2 transition-all duration-200 ease-out overflow-y-auto overflow-x-hidden ${
            showDestinationMode
              ? 'max-h-[calc(100dvh-env(safe-area-inset-top,0px)-280px)]'
              : 'max-h-[calc(100dvh-env(safe-area-inset-top,0px)-140px)]'
          } ${
            leftMenuCollapsed
              ? 'max-w-0 opacity-0 pl-0 pr-0 pointer-events-none'
              : 'max-w-[260px] opacity-100 pl-3 pr-1 pointer-events-auto'
          }`}
        >
        {/* Route summary / hall-transfer card when route is active */}
        {showRoute && (
          <div
            className={`pointer-events-auto px-3 py-2 rounded-xl border text-xs shadow-lg backdrop-blur space-y-1.5 ${
              isLight
                ? 'bg-white/95 border-sky-400 text-slate-900'
                : 'bg-slate-900/92 border-sky-500/50 text-slate-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className={`font-bold flex items-center gap-1 ${isLight ? 'text-sky-700' : 'text-sky-300'}`}>
                <RouteIcon className="w-3.5 h-3.5" />
                <span>
                  {routeMode === 'hall-transfer'
                    ? 'ホール間移動'
                    : `巡回ルート (${routeResult?.stops.length ?? 0}件)`}
                </span>
              </div>
              <button
                type="button"
                onClick={handleRequestClearRoute}
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-0.5 active:scale-95 ${
                  isLight
                    ? 'bg-rose-100 text-rose-700 border border-rose-300 hover:bg-rose-200'
                    : 'bg-rose-500/20 text-rose-200 border border-rose-400/50 hover:bg-rose-500/30'
                }`}
                title="ルートを閉じる"
              >
                <X className="w-3 h-3" />
                <span>消去</span>
              </button>
            </div>

            {/* 2-mode switcher: Favorites patrol vs Hall-to-Hall transfer */}
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setRouteMode('favorites')}
                className={`min-h-[32px] px-1.5 py-1 rounded text-[10px] font-bold border active:scale-95 ${
                  routeMode === 'favorites'
                    ? 'bg-sky-600 border-sky-600 text-white'
                    : isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-700'
                      : 'bg-slate-800 border-slate-600 text-slate-300'
                }`}
              >
                お気に入り巡回
              </button>
              <button
                type="button"
                onClick={() => setRouteMode('hall-transfer')}
                className={`min-h-[32px] px-1.5 py-1 rounded text-[10px] font-bold border active:scale-95 ${
                  routeMode === 'hall-transfer'
                    ? 'bg-sky-600 border-sky-600 text-white'
                    : isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-700'
                      : 'bg-slate-800 border-slate-600 text-slate-300'
                }`}
              >
                ホール間移動
              </button>
            </div>

            {routeMode === 'hall-transfer' ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1">
                  <select
                    aria-label="出発ホール"
                    value={transferFromHall}
                    onChange={(e) => setTransferFromHall(e.target.value as HallTransferKey)}
                    className={`flex-1 min-h-[36px] px-1.5 py-1 rounded border text-xs font-bold ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-900'
                        : 'bg-slate-800 border-slate-600 text-slate-100'
                    }`}
                  >
                    {HALL_TRANSFER_LIST.map((h) => (
                      <option key={h} value={h}>
                        発: {h}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={swapTransferHalls}
                    className={`min-w-[34px] min-h-[36px] rounded border flex items-center justify-center active:scale-95 ${
                      isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                        : 'bg-slate-800 border-slate-600 text-slate-200 hover:bg-slate-700'
                    }`}
                    title="出発と到着を入れ替え"
                    aria-label="出発と到着を入れ替え"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  </button>
                  <select
                    aria-label="到着ホール"
                    value={transferToHall}
                    onChange={(e) => setTransferToHall(e.target.value as HallTransferKey)}
                    className={`flex-1 min-h-[36px] px-1.5 py-1 rounded border text-xs font-bold ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-900'
                        : 'bg-slate-800 border-slate-600 text-slate-100'
                    }`}
                  >
                    {HALL_TRANSFER_LIST.map((h) => (
                      <option key={h} value={h}>
                        着: {h}
                      </option>
                    ))}
                  </select>
                </div>

                {hallTransferResult && (
                  <>
                    <div className={`text-[11px] font-semibold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                      経由: {hallTransferResult.viaNote}
                    </div>
                    <div className={`${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      {hallTransferResult.totalDistanceM > 0
                        ? `約 ${hallTransferResult.totalDistanceM}m / 徒歩 ${hallTransferResult.estimatedMinutes}分目安`
                        : '別のホールを選ぶと移動ルートが出ます'}
                    </div>
                  </>
                )}

                {transferFromHall.startsWith('南') && transferToHall.startsWith('東') && (
                  <div className="pt-1 border-t border-slate-300/60 dark:border-slate-700/60 flex items-center gap-1.5">
                    <span className={`text-[10px] font-bold shrink-0 ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                      南→東:
                    </span>
                    <div className="flex-1 grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => setSouthToEastMode('bridge')}
                        className={`min-h-[32px] px-1.5 py-1 rounded text-[10px] font-bold border active:scale-95 ${
                          southToEastMode === 'bridge'
                            ? 'bg-sky-600 border-sky-600 text-white'
                            : isLight
                              ? 'bg-slate-50 border-slate-300 text-slate-700'
                              : 'bg-slate-800 border-slate-600 text-slate-300'
                        }`}
                      >
                        2Fブリッジ
                      </button>
                      <button
                        type="button"
                        onClick={() => setSouthToEastMode('outdoor')}
                        className={`min-h-[32px] px-1.5 py-1 rounded text-[10px] font-bold border active:scale-95 ${
                          southToEastMode === 'outdoor'
                            ? 'bg-sky-600 border-sky-600 text-white'
                            : isLight
                              ? 'bg-slate-50 border-slate-300 text-slate-700'
                              : 'bg-slate-800 border-slate-600 text-slate-300'
                        }`}
                      >
                        西側外周
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : routeResult && routeResult.stops.length > 0 ? (
              <>
                {routeResult.hallOrder.length > 0 && (
                  <div className={`text-[11px] font-semibold ${isLight ? 'text-amber-700' : 'text-amber-300'}`}>
                    順: {routeResult.hallOrder.join(' → ')}
                  </div>
                )}
                <div className={`${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  起点:{' '}
                  <span className={`font-semibold ${isLight ? 'text-emerald-700' : 'text-emerald-300'}`}>
                    {routeResult.stops[0].circle.name}
                  </span>
                </div>
                <div className={`${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  約 {routeResult.totalDistanceM}m / 徒歩 {routeResult.estimatedMinutes}分目安
                </div>
                <div className="flex items-center gap-2.5 text-[10px] font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <span className={`inline-block w-3 h-1 rounded-full ${isLight ? 'bg-[#2563eb]' : 'bg-[#38bdf8]'}`} />
                    <span className={isLight ? 'text-blue-700' : 'text-sky-300'}>辿った区間</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className={`inline-block w-3 h-1 rounded-full ${isLight ? 'bg-[#dc2626]' : 'bg-[#f87171]'}`} />
                    <span className={isLight ? 'text-red-700' : 'text-rose-300'}>向かう区間</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPriorityFirstRoute(!priorityFirstRoute)}
                  className={`w-full min-h-[32px] px-2 py-1 rounded text-[10px] font-bold border flex items-center justify-between gap-1 active:scale-95 ${
                    priorityFirstRoute
                      ? 'bg-[#d95f02] border-[#d95f02] text-white'
                      : isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-700'
                        : 'bg-slate-800 border-slate-600 text-slate-300'
                  }`}
                  title="最優先(★)を先に回るか、純粋な距離順で回るかを切替"
                >
                  <span>★ 最優先を先に移動</span>
                  <span>{priorityFirstRoute ? 'ON' : 'OFF (距離順)'}</span>
                </button>
                {routeResult.hallOrder.some((h) => h.startsWith('南')) &&
                  routeResult.hallOrder.some((h) => h.startsWith('東')) && (
                    <div className="pt-1 border-t border-slate-300/60 dark:border-slate-700/60 flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold shrink-0 ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                        南→東:
                      </span>
                      <div className="flex-1 grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => setSouthToEastMode('bridge')}
                          className={`min-h-[32px] px-1.5 py-1 rounded text-[10px] font-bold border active:scale-95 ${
                            southToEastMode === 'bridge'
                              ? 'bg-sky-600 border-sky-600 text-white'
                              : isLight
                                ? 'bg-slate-50 border-slate-300 text-slate-700'
                                : 'bg-slate-800 border-slate-600 text-slate-300'
                          }`}
                        >
                          2Fブリッジ
                        </button>
                        <button
                          type="button"
                          onClick={() => setSouthToEastMode('outdoor')}
                          className={`min-h-[32px] px-1.5 py-1 rounded text-[10px] font-bold border active:scale-95 ${
                            southToEastMode === 'outdoor'
                              ? 'bg-sky-600 border-sky-600 text-white'
                              : isLight
                                ? 'bg-slate-50 border-slate-300 text-slate-700'
                                : 'bg-slate-800 border-slate-600 text-slate-300'
                          }`}
                        >
                          西側外周
                        </button>
                      </div>
                    </div>
                  )}
              </>
            ) : (
              <div className={`text-[11px] leading-snug ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                席をタップしてお気に入り登録すると巡回ルートが出ます。ホール間だけの移動は上の「ホール間移動」タブで確認できます。
              </div>
            )}

            <div className="pt-1 border-t border-slate-300/60 dark:border-slate-700/60 space-y-1.5">
              <button
                type="button"
                onClick={() => setShowRouteHelp((v) => !v)}
                className={`w-full min-h-[34px] px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 active:scale-95 ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-[#1b365d] hover:bg-slate-100'
                    : 'bg-slate-800 border-slate-600 text-sky-200 hover:bg-slate-700'
                }`}
              >
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span>{showRouteHelp ? 'ルートの決め方を閉じる' : 'ルートの決め方を見る'}</span>
              </button>

              {showRouteHelp && (
                <div
                  className={`p-2 rounded-lg border text-[10px] leading-relaxed space-y-1 ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-700'
                      : 'bg-slate-950/70 border-slate-700 text-slate-300'
                  }`}
                >
                  <div>
                    <span className="font-bold">① 最優先(★)＋近傍回収：</span>
                    まず★とすぐ近く（徒歩約18m以内）のお気に入りを回収してから次へ進みます。
                  </div>
                  <div>
                    <span className="font-bold">② 全体の総距離を優先：</span>
                    残りの席はホール全体の合計移動距離が短くなる順で組むため、手前を後回しにして奥から折り返す場合があります。
                  </div>
                  <div>
                    <span className="font-bold">③ 起点の変更：</span>
                    好きな席をタップ→「起点に設定」で出発点を変えられます。
                  </div>
                  <div>
                    <span className="font-bold">④ 棟間の一方通行：</span>
                    C109 1日目の実績をもとに方向別ルート（西→東は外回り、東→西・南は2F連絡ブリッジ等）で引いています。
                  </div>
                  <div>
                    <span className="font-bold">⑤ 線の色：</span>
                    青＝訪問済み区間、赤＝これから向かう区間です。
                  </div>
                </div>
              )}

              <div className={`text-[10px] ${isLight ? 'text-amber-800' : 'text-amber-300/90'}`}>
                ※棟間の一方通行・規制は時間で変動（現地誘導優先）
              </div>
            </div>
          </div>
        )}

        {/* Queue legend & 3-category switcher card when showQueues is active */}
        {showQueues && (
          <div
            className={`pointer-events-auto px-3 py-2.5 rounded-xl border text-xs shadow-lg backdrop-blur space-y-2 ${
              isLight
                ? 'bg-white/96 border-orange-400 text-slate-900'
                : 'bg-slate-900/94 border-orange-500/60 text-slate-100'
            }`}
          >
          <div className="flex items-center justify-between gap-2">
            <span className={`font-bold flex items-center gap-1 ${isLight ? 'text-orange-700' : 'text-orange-300'}`}>
              <Users className="w-3.5 h-3.5" />
              <span>{C109_QUEUE_DATASET.eventId} 待機列 ({C109_QUEUE_DATASET.versionDate})</span>
            </span>
            <button
              type="button"
              onClick={() => setShowQueues(false)}
              className={`min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg ${isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}
              aria-label="待機列表示を閉じる"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3-category single-select buttons + All (>= 44px touch targets) */}
          <div className="grid grid-cols-2 gap-1.5">
            {C109_QUEUE_DATASET.categories.map((cat) => {
              const active = activeQueueMode === cat.category;
              return (
                <button
                  key={cat.category}
                  type="button"
                  onClick={() => setActiveQueueMode(cat.category)}
                  className={`min-h-[44px] px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 border transition active:scale-95 ${
                    active
                      ? isLight
                        ? 'bg-slate-900 border-slate-900 text-white shadow'
                        : 'bg-slate-100 border-white text-slate-900 shadow'
                      : isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-700'
                        : 'bg-slate-800/80 border-slate-700 text-slate-300'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="truncate">{cat.shortLabel}</span>
                </button>
              );
            })}
            {C109_QUEUE_DATASET.categories.length > 1 && (
              <button
                type="button"
                onClick={() => setActiveQueueMode('all')}
                className={`min-h-[44px] px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center border transition active:scale-95 ${
                  activeQueueMode === 'all'
                    ? isLight
                      ? 'bg-slate-900 border-slate-900 text-white shadow'
                      : 'bg-slate-100 border-white text-slate-900 shadow'
                    : isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-700'
                      : 'bg-slate-800/80 border-slate-700 text-slate-300'
                }`}
              >
                全部表示
              </button>
            )}
          </div>
          {C109_QUEUE_DATASET.categories.length === 1 && (
            <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              ※東・午前／午後入場は一旦停止中（西南・午前に集中）
            </div>
          )}

          {/* Active category concise legend + detail button */}
          {(() => {
            const curCat =
              C109_QUEUE_DATASET.categories.find((c) => c.category === activeQueueMode) ??
              C109_QUEUE_DATASET.categories[0];
            return (
              <div className="space-y-1.5">
                <div className={`text-[10px] leading-snug space-y-0.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  <div>
                    <span className="font-bold">待機:</span> {curCat.waitAreaLabel}
                  </div>
                  <div>
                    <span className="font-bold">入口:</span> {curCat.entryLabel}
                  </div>
                  <div className={isLight ? 'text-amber-800 font-semibold' : 'text-amber-300 font-semibold'}>
                    ※当日のスタッフ・警備員の誘導を優先
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedQueueCategory(curCat.category)}
                  className={`w-full min-h-[44px] px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 border active:scale-95 ${
                    isLight
                      ? 'bg-sky-600 border-sky-700 text-white'
                      : 'bg-sky-600/90 border-sky-400 text-white'
                  }`}
                >
                  <Info className="w-4 h-4" />
                  <span>道順・情報源・未確認を見る</span>
                </button>
              </div>
            );
          })()}
        </div>
      )}

        {/* Optional Cosplay area legend card when showCosplay is active */}
        {showCosplay && (
          <div
            className={`pointer-events-auto px-3 py-2.5 rounded-xl border text-xs shadow-lg backdrop-blur space-y-1.5 ${
              isLight
                ? 'bg-white/96 border-pink-400 text-slate-900'
                : 'bg-slate-900/94 border-pink-500/60 text-slate-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`font-bold flex items-center gap-1 ${isLight ? 'text-pink-700' : 'text-pink-300'}`}>
                <Camera className="w-3.5 h-3.5" />
                <span>{C109_COSPLAY_DATASET.eventId} コスプレ・更衣室</span>
              </span>
              <button
                type="button"
                onClick={() => setShowCosplay(false)}
                className={`min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg ${isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}
                aria-label="コスプレエリア表示を閉じる"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className={`text-[10px] leading-snug ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              東8内外・東7外・庭園・屋上展示場 ／ 更衣室: 会議棟(男6F/女1F)・TFT(西館2F)
            </div>
            <button
              type="button"
              onClick={() => setSelectedCosplayId(C109_COSPLAY_DATASET.items[0].id)}
              className={`w-full min-h-[44px] px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 border active:scale-95 ${
                isLight
                  ? 'bg-pink-600 border-pink-700 text-white'
                  : 'bg-pink-600/90 border-pink-400 text-white'
              }`}
            >
              <Info className="w-4 h-4" />
              <span>利用時間・更衣室・詳細を見る</span>
            </button>
          </div>
        )}
        </div>

        {/* Triangle tab to tuck/expand the left-side menu (shown only when left menu is active) */}
        <button
          type="button"
          onClick={() => setLeftMenuCollapsed((v) => !v)}
          aria-label={leftMenuCollapsed ? '左メニューを開く' : '左メニューを左端にたたむ'}
          title={leftMenuCollapsed ? '左メニューを開く' : '左メニューを左端にたたむ'}
          className="pointer-events-auto min-w-[44px] min-h-[52px] flex items-center justify-start pl-0 active:scale-95"
        >
          <span
            className={`w-7 h-12 flex items-center justify-center rounded-r-lg border border-l-0 shadow-md backdrop-blur ${
              isLight
                ? 'bg-white/95 border-[#1b365d]/60 text-[#1b365d]'
                : 'bg-slate-900/92 border-slate-600 text-slate-100'
            }`}
          >
            <svg viewBox="0 0 12 18" className="w-3 h-4 fill-current" aria-hidden="true">
              {leftMenuCollapsed ? (
                <polygon points="2,1 10,9 2,17" />
              ) : (
                <polygon points="10,1 2,9 10,17" />
              )}
            </svg>
          </span>
        </button>
      </div>
      )}

      {styleError && basemapMode === 'offline' && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-amber-950/90 border border-amber-500/50 text-[11px] text-amber-200"
          style={{ top: 'calc(env(safe-area-inset-top, 0px) + 104px)' }}
        >
          回線が遅い・オフラインのため館内マップのみで表示中
        </div>
      )}

      {/* Confirm dialog for clearing route */}
      {showRouteClearConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowRouteClearConfirm(false)}
        >
          <div
            className={`w-full max-w-xs rounded-2xl border p-4 shadow-2xl space-y-3 ${
              isLight
                ? 'bg-white border-slate-300 text-slate-900'
                : 'bg-slate-900 border-slate-700 text-slate-100'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 className="text-sm font-bold">巡回ルートを消去しますか？</h3>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                現在の巡回ルート表示とルート起点設定をリセットします（お気に入りリスト自体は消えません）。
              </p>
            </div>

            <label className="flex items-center gap-2.5 min-h-[44px] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={dontAskRouteClearAgain}
                onChange={(e) => setDontAskRouteClearAgain(e.target.checked)}
                className="w-4 h-4 rounded accent-sky-500"
              />
              <span className={`text-xs font-medium ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                次回から確認しない
              </span>
            </label>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowRouteClearConfirm(false)}
                className={`flex-1 min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold active:scale-95 ${
                  isLight
                    ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                    : 'bg-slate-800 border-slate-600 text-slate-200 hover:bg-slate-700'
                }`}
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleConfirmClearRoute}
                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow active:scale-95"
              >
                消去する
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
