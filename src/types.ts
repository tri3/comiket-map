export interface FavoriteCircle {
  id: number;
  name: string;
  day: number;
  space: string;
  priority: boolean;
  color: number;
  visited: boolean;
  xHandle: string | null;
}

export interface FavoritesPayload {
  circles: FavoriteCircle[];
  count?: number;
  exportedAt?: string;
  source?: string;
}

export interface ParsedSpace {
  raw: string;
  area: '東' | '西' | '南';
  hallNum: number;
  hallKey: string; // e.g. "西1"
  block: string;   // e.g. "ま"
  num: number;     // e.g. 41
  side: 'a' | 'b' | 'ab' | '';
  spaceKey: string; // e.g. "西1ま41" (booth-level key for map geometry)
}

export interface HallCalibration {
  originLng: number;
  originLat: number;
  bearingDeg: number;
  scale: number;
}

export interface SpaceMeta {
  featureId: number;
  spaceKey: string; // e.g. "西1ま41"
  hallKey: string;
  block: string;
  num: number;
  label: string;    // e.g. "ま41"
  isWall: boolean;
  localX: number;
  localY: number;
  /** Front-facing aisle coordinate (in hall-local meters) for non-clipping routing */
  accessX: number;
  accessY: number;
  /** Whether the booth fronts onto a vertical aisle ('v') or horizontal aisle ('h') */
  aisleAxis: 'v' | 'h';
  centerLng: number;
  centerLat: number;
}
