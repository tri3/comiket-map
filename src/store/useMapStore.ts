import { create } from 'zustand';
import type { FavoriteCircle, FavoritesPayload, HallCalibration } from '../types';
import { DEFAULT_WEST1_CALIBRATION } from '../lib/west1Geometry';
import type { QueueCategoryId } from '../data/queues/c109';
import type { HallTransferKey, SouthToEastMode } from '../lib/routeOptimizer';

const STORAGE_KEY_CIRCLES = 'comiket-map:circles:v1';
const STORAGE_KEY_CALIBRATION = 'comiket-map:west1-cal:v3';
const STORAGE_KEY_ORIGIN = 'comiket-map:origin-circle-id:v1';
const STORAGE_KEY_ORIENTATION = 'comiket-map:orientation:v1';
const STORAGE_KEY_THEME = 'comiket-map:theme:v1';
const STORAGE_KEY_SOUTH_TO_EAST = 'comiket-map:south-to-east-mode:v1';

export type DayFilter = 'all' | 2 | 3;
export type BasemapMode = 'osm' | 'offline';
export type OrientationMode = 'north' | 'south' | 'south_official';
export type ThemeMode = 'dark' | 'light';
export type RouteMode = 'favorites' | 'hall-transfer';

interface MapStoreState {
  circles: FavoriteCircle[];
  loadedSource: string;
  dayFilter: DayFilter;
  searchQuery: string;
  showVisited: boolean;
  showRoute: boolean;
  showDestinationMode: boolean;
  routeMode: RouteMode;
  transferFromHall: HallTransferKey;
  transferToHall: HallTransferKey;
  showQueues: boolean;
  activeQueueMode: QueueCategoryId | 'all';
  selectedQueueCategory: QueueCategoryId | null;
  showCosplay: boolean;
  selectedCosplayId: string | null;
  priorityFirstRoute: boolean;
  southToEastMode: SouthToEastMode;
  basemapMode: BasemapMode;
  orientationMode: OrientationMode;
  theme: ThemeMode;
  selectedSpaceKey: string | null;
  selectedCircleId: number | null;
  nearbySpaceKeys: string[];
  originCircleId: number | null;
  calibration: HallCalibration;
  showCalibration: boolean;
  showListDrawer: boolean;
  focusRequest: { spaceKey: string; seq: number } | null;

  hydrate: () => Promise<void>;
  importPayload: (payload: FavoritesPayload, sourceLabel?: string) => void;
  addCircle: (input: {
    space: string;
    name: string;
    day: number;
    color: number;
    priority: boolean;
  }) => FavoriteCircle;
  removeCircle: (circleId: number) => void;
  clearCircles: () => void;
  toggleVisited: (circleId: number) => void;
  clearAllVisited: (day?: DayFilter) => void;
  togglePriority: (circleId: number) => void;
  setDayFilter: (day: DayFilter) => void;
  setSearchQuery: (q: string) => void;
  setShowVisited: (v: boolean) => void;
  setShowRoute: (v: boolean) => void;
  setShowDestinationMode: (v: boolean) => void;
  setRouteMode: (mode: RouteMode) => void;
  setTransferFromHall: (hall: HallTransferKey) => void;
  setTransferToHall: (hall: HallTransferKey) => void;
  swapTransferHalls: () => void;
  setShowQueues: (v: boolean) => void;
  setActiveQueueMode: (mode: QueueCategoryId | 'all') => void;
  setSelectedQueueCategory: (id: QueueCategoryId | null) => void;
  setShowCosplay: (v: boolean) => void;
  setSelectedCosplayId: (id: string | null) => void;
  setPriorityFirstRoute: (v: boolean) => void;
  setSouthToEastMode: (mode: SouthToEastMode) => void;
  setBasemapMode: (m: BasemapMode) => void;
  toggleOrientationMode: () => void;
  toggleTheme: () => void;
  selectSpace: (spaceKey: string | null, nearbyKeys?: string[], preferredCircleId?: number | null) => void;
  selectCircleAndFocus: (circle: FavoriteCircle, spaceKey: string | null) => void;
  setOriginCircleId: (circleId: number | null) => void;
  updateCalibration: (patch: Partial<HallCalibration>) => void;
  resetCalibration: () => void;
  setShowCalibration: (v: boolean) => void;
  setShowListDrawer: (v: boolean) => void;
}

function loadSavedCalibration(): HallCalibration {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CALIBRATION);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<HallCalibration>;
      if (
        typeof parsed.originLng === 'number' &&
        typeof parsed.originLat === 'number' &&
        typeof parsed.bearingDeg === 'number' &&
        typeof parsed.scale === 'number'
      ) {
        return parsed as HallCalibration;
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_WEST1_CALIBRATION;
}

function loadSavedOrigin(): number | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ORIGIN);
    if (raw) {
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    }
  } catch {
    // ignore
  }
  return null;
}

function loadSavedOrientation(): OrientationMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ORIENTATION);
    if (raw === 'north' || raw === 'south' || raw === 'south_official') return raw;
  } catch {
    // ignore
  }
  return 'north';
}

function loadSavedTheme(): ThemeMode {
  try {
    if (
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('design') === 'academic'
    ) {
      return 'light';
    }
    const raw = localStorage.getItem(STORAGE_KEY_THEME);
    if (raw === 'dark' || raw === 'light') return raw;
  } catch {
    // ignore
  }
  return 'light';
}

function loadSavedSouthToEastMode(): SouthToEastMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SOUTH_TO_EAST);
    if (raw === 'bridge' || raw === 'outdoor') return raw;
  } catch {
    // ignore
  }
  return 'bridge';
}

export const useMapStore = create<MapStoreState>((set, get) => ({
  circles: [],
  loadedSource: '',
  dayFilter: 2, // Default to Day 2 (12/30) which has 23 West 1 favorites
  searchQuery: '',
  showVisited: true,
  showRoute: false,
  showDestinationMode: false,
  routeMode: 'favorites',
  transferFromHall: '西1',
  transferToHall: '東1',
  showQueues: false,
  activeQueueMode: 'southwest-morning',
  selectedQueueCategory: null,
  showCosplay: false,
  selectedCosplayId: null,
  priorityFirstRoute: true,
  southToEastMode: loadSavedSouthToEastMode(),
  basemapMode: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'osm',
  orientationMode: loadSavedOrientation(),
  theme: loadSavedTheme(),
  selectedSpaceKey: null,
  selectedCircleId: null,
  nearbySpaceKeys: [],
  originCircleId: loadSavedOrigin(),
  calibration: loadSavedCalibration(),
  showCalibration: false,
  showListDrawer: false,
  focusRequest: null,

  hydrate: async () => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CIRCLES);
      if (saved) {
        const parsed = JSON.parse(saved) as FavoritesPayload;
        if (Array.isArray(parsed.circles)) {
          set({
            circles: parsed.circles,
            loadedSource: parsed.source ?? '端末保存データ',
          });
          return;
        }
      }
    } catch {
      // ignore corrupted storage
    }
    set({ circles: [], loadedSource: '' });
  },

  clearCircles: () => {
    localStorage.removeItem(STORAGE_KEY_CIRCLES);
    localStorage.removeItem(STORAGE_KEY_ORIGIN);
    set({
      circles: [],
      loadedSource: '',
      originCircleId: null,
      selectedSpaceKey: null,
      selectedCircleId: null,
      nearbySpaceKeys: [],
      showRoute: false,
    });
  },

  importPayload: (payload, sourceLabel) => {
    const normalized: FavoritesPayload = {
      circles: payload.circles,
      count: payload.circles.length,
      exportedAt: new Date().toISOString(),
      source: sourceLabel ?? payload.source ?? 'JSONインポート',
    };
    localStorage.setItem(STORAGE_KEY_CIRCLES, JSON.stringify(normalized));
    set({
      circles: normalized.circles,
      loadedSource: normalized.source ?? 'JSONインポート',
    });
  },

  addCircle: (input) => {
    const current = get().circles;
    const nextId = current.reduce((max, c) => (c.id > max ? c.id : max), 0) + 1;
    const created: FavoriteCircle = {
      id: nextId,
      name: input.name.trim() || input.space,
      day: input.day,
      space: input.space,
      priority: input.priority,
      color: input.color,
      visited: false,
      xHandle: null,
    };
    const next = [...current, created];
    const source = get().loadedSource || '端末手動登録';
    const payload: FavoritesPayload = {
      circles: next,
      count: next.length,
      exportedAt: new Date().toISOString(),
      source,
    };
    localStorage.setItem(STORAGE_KEY_CIRCLES, JSON.stringify(payload));
    set({
      circles: next,
      loadedSource: source,
      selectedCircleId: created.id,
    });
    return created;
  },

  removeCircle: (circleId) => {
    const next = get().circles.filter((c) => c.id !== circleId);
    const nextOrigin = get().originCircleId === circleId ? null : get().originCircleId;
    if (nextOrigin === null && get().originCircleId === circleId) {
      localStorage.removeItem(STORAGE_KEY_ORIGIN);
    }
    if (next.length === 0) {
      localStorage.removeItem(STORAGE_KEY_CIRCLES);
      set({
        circles: [],
        loadedSource: '',
        originCircleId: null,
        selectedCircleId: null,
        showRoute: false,
      });
      return;
    }
    const payload: FavoritesPayload = {
      circles: next,
      count: next.length,
      exportedAt: new Date().toISOString(),
      source: get().loadedSource || '端末手動登録',
    };
    localStorage.setItem(STORAGE_KEY_CIRCLES, JSON.stringify(payload));
    set({
      circles: next,
      originCircleId: nextOrigin,
      selectedCircleId: get().selectedCircleId === circleId ? null : get().selectedCircleId,
    });
  },

  toggleVisited: (circleId) => {
    const next = get().circles.map((c) =>
      c.id === circleId ? { ...c, visited: !c.visited } : c
    );
    const payload: FavoritesPayload = {
      circles: next,
      count: next.length,
      exportedAt: new Date().toISOString(),
      source: get().loadedSource,
    };
    localStorage.setItem(STORAGE_KEY_CIRCLES, JSON.stringify(payload));
    set({ circles: next });
  },

  clearAllVisited: (day = 'all') => {
    const next = get().circles.map((c) =>
      day === 'all' || c.day === day ? { ...c, visited: false } : c
    );
    const payload: FavoritesPayload = {
      circles: next,
      count: next.length,
      exportedAt: new Date().toISOString(),
      source: get().loadedSource,
    };
    localStorage.setItem(STORAGE_KEY_CIRCLES, JSON.stringify(payload));
    set({ circles: next });
  },

  togglePriority: (circleId) => {
    const next = get().circles.map((c) =>
      c.id === circleId ? { ...c, priority: !c.priority } : c
    );
    const payload: FavoritesPayload = {
      circles: next,
      count: next.length,
      exportedAt: new Date().toISOString(),
      source: get().loadedSource,
    };
    localStorage.setItem(STORAGE_KEY_CIRCLES, JSON.stringify(payload));
    set({ circles: next });
  },

  setDayFilter: (dayFilter) => set({ dayFilter }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setShowVisited: (showVisited) => set({ showVisited }),
  setShowRoute: (showRoute) =>
    set((state) => ({
      showRoute,
      routeMode:
        showRoute && state.circles.length === 0 ? 'hall-transfer' : state.routeMode,
    })),
  setShowDestinationMode: (showDestinationMode) =>
    set((state) => ({
      showDestinationMode,
      selectedSpaceKey: showDestinationMode ? null : state.selectedSpaceKey,
      selectedQueueCategory: showDestinationMode ? null : state.selectedQueueCategory,
      selectedCosplayId: showDestinationMode ? null : state.selectedCosplayId,
      showListDrawer: showDestinationMode ? false : state.showListDrawer,
      showCalibration: showDestinationMode ? false : state.showCalibration,
    })),
  setRouteMode: (routeMode) => set({ routeMode }),
  setTransferFromHall: (transferFromHall) => set({ transferFromHall }),
  setTransferToHall: (transferToHall) => set({ transferToHall }),
  swapTransferHalls: () =>
    set((state) => ({
      transferFromHall: state.transferToHall,
      transferToHall: state.transferFromHall,
    })),
  setShowQueues: (showQueues) =>
    set((state) => ({
      showQueues,
      selectedQueueCategory: showQueues ? state.selectedQueueCategory : null,
    })),
  setActiveQueueMode: (activeQueueMode) => set({ activeQueueMode }),
  setSelectedQueueCategory: (selectedQueueCategory) =>
    set((state) => ({
      selectedQueueCategory,
      selectedCosplayId: selectedQueueCategory ? null : state.selectedCosplayId,
      selectedSpaceKey: selectedQueueCategory ? null : state.selectedSpaceKey,
      selectedCircleId: selectedQueueCategory ? null : state.selectedCircleId,
    })),
  setShowCosplay: (showCosplay) =>
    set((state) => ({
      showCosplay,
      selectedCosplayId: showCosplay ? state.selectedCosplayId : null,
    })),
  setSelectedCosplayId: (selectedCosplayId) =>
    set((state) => ({
      selectedCosplayId,
      selectedQueueCategory: selectedCosplayId ? null : state.selectedQueueCategory,
      selectedSpaceKey: selectedCosplayId ? null : state.selectedSpaceKey,
      selectedCircleId: selectedCosplayId ? null : state.selectedCircleId,
    })),
  setPriorityFirstRoute: (priorityFirstRoute) => set({ priorityFirstRoute }),
  setSouthToEastMode: (southToEastMode) => {
    try {
      localStorage.setItem(STORAGE_KEY_SOUTH_TO_EAST, southToEastMode);
    } catch {
      // ignore
    }
    set({ southToEastMode });
  },
  setBasemapMode: (basemapMode) => set({ basemapMode }),
  toggleOrientationMode: () => {
    const cur = get().orientationMode;
    const next: OrientationMode =
      cur === 'north' ? 'south' : cur === 'south' ? 'south_official' : 'north';
    localStorage.setItem(STORAGE_KEY_ORIENTATION, next);
    set({ orientationMode: next });
  },
  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(STORAGE_KEY_THEME, next);
    set({ theme: next });
  },

  selectSpace: (spaceKey, nearbyKeys = [], preferredCircleId = null) =>
    set({
      selectedSpaceKey: spaceKey,
      selectedCircleId: preferredCircleId,
      nearbySpaceKeys: nearbyKeys,
    }),

  selectCircleAndFocus: (circle, spaceKey) =>
    set((state) => ({
      dayFilter: state.dayFilter === 'all' || state.dayFilter === circle.day ? state.dayFilter : (circle.day as DayFilter),
      selectedSpaceKey: spaceKey,
      selectedCircleId: circle.id,
      nearbySpaceKeys: spaceKey ? [spaceKey] : [],
      showListDrawer: false,
      focusRequest: spaceKey
        ? { spaceKey, seq: (state.focusRequest?.seq ?? 0) + 1 }
        : state.focusRequest,
    })),

  setOriginCircleId: (circleId) => {
    if (circleId === null) {
      localStorage.removeItem(STORAGE_KEY_ORIGIN);
    } else {
      localStorage.setItem(STORAGE_KEY_ORIGIN, String(circleId));
    }
    set({ originCircleId: circleId, showRoute: circleId !== null ? true : get().showRoute });
  },

  updateCalibration: (patch) => {
    const next = { ...get().calibration, ...patch };
    localStorage.setItem(STORAGE_KEY_CALIBRATION, JSON.stringify(next));
    set({ calibration: next });
  },

  resetCalibration: () => {
    localStorage.removeItem(STORAGE_KEY_CALIBRATION);
    set({ calibration: DEFAULT_WEST1_CALIBRATION });
  },

  setShowCalibration: (showCalibration) => set({ showCalibration }),
  setShowListDrawer: (showListDrawer) => set({ showListDrawer }),
}));
