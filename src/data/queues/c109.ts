import type { FeatureCollection, LineString, Point, Polygon } from 'geojson';
import rawC109 from './c109.json';

export type QueueCategoryId =
  | 'east-morning'
  | 'southwest-morning'
  | 'afternoon'
  | 'early-east'
  | 'early-southwest';

export type QueueConfidence = 'official' | 'experienced' | 'memory' | 'report';
export type QueueLineKind = 'main' | 'alt' | 'extension' | 'watermark' | 'wristband';
export type QueueLandmarkKind = 'station' | 'bus' | 'wait' | 'entry' | 'landmark';

export interface QueueLandmark {
  name: string;
  kind: QueueLandmarkKind;
  color?: string;
  coordinates: [number, number];
}

export interface QueueAreaDef {
  name: string;
  color?: string;
  coordinates: [number, number][][];
}

export interface QueueLineDef {
  name: string;
  kind: QueueLineKind;
  coordinates: [number, number][];
}

export interface QueueCategoryData {
  category: QueueCategoryId;
  enabled?: boolean;
  label: string;
  shortLabel: string;
  color: string;
  validTimeLabel: string;
  waitAreaLabel: string;
  entryLabel: string;
  sourceLabel: string;
  sourceDate: string;
  confidence: QueueConfidence;
  confirmedItems: string[];
  unconfirmedItems: string[];
  steps: string[];
  notes: string[];
  landmarks: QueueLandmark[];
  areas: QueueAreaDef[];
  lines: QueueLineDef[];
}

export interface QueueEventJson {
  eventId: string;
  title: string;
  versionDate: string;
  globalNotice: string;
  categories: QueueCategoryData[];
}

export interface QueueEventDataset extends QueueEventJson {
  areas: FeatureCollection<Polygon>;
  mainFlows: FeatureCollection<LineString>;
  altFlows: FeatureCollection<LineString>;
  extensionFlows: FeatureCollection<LineString>;
  watermarkFlows: FeatureCollection<LineString>;
  watermarkTips: FeatureCollection<Point>;
  wristbandZones: FeatureCollection<LineString>;
  labels: FeatureCollection<Point>;
}

export function getConfidenceBadge(confidence: QueueConfidence): {
  label: string;
  tone: 'emerald' | 'sky' | 'amber' | 'orange';
} {
  switch (confidence) {
    case 'official':
      return { label: '公式案内確認済み', tone: 'emerald' };
    case 'experienced':
      return { label: '実体験ベース', tone: 'sky' };
    case 'memory':
      return { label: '過去の記憶・公式要照合', tone: 'amber' };
    case 'report':
      return { label: '当日報告・参考（一部未確定）', tone: 'orange' };
  }
}

function buildDataset(json: QueueEventJson): QueueEventDataset {
  const areaFeatures: FeatureCollection<Polygon>['features'] = [];
  const mainFeatures: FeatureCollection<LineString>['features'] = [];
  const altFeatures: FeatureCollection<LineString>['features'] = [];
  const extFeatures: FeatureCollection<LineString>['features'] = [];
  const wmFeatures: FeatureCollection<LineString>['features'] = [];
  const wmTipFeatures: FeatureCollection<Point>['features'] = [];
  const wbFeatures: FeatureCollection<LineString>['features'] = [];
  const labelFeatures: FeatureCollection<Point>['features'] = [];

  const activeCategories = json.categories.filter((c) => c.enabled !== false);
  for (const cat of activeCategories) {
    for (const a of cat.areas) {
      areaFeatures.push({
        type: 'Feature',
        properties: {
          category: cat.category,
          color: a.color ?? cat.color,
          name: a.name,
        },
        geometry: {
          type: 'Polygon',
          coordinates: a.coordinates,
        },
      });
    }

    for (const ln of cat.lines) {
      const feat = {
        type: 'Feature' as const,
        properties: {
          category: cat.category,
          color: cat.color,
          kind: ln.kind,
          name: ln.name,
        },
        geometry: {
          type: 'LineString' as const,
          coordinates: ln.coordinates,
        },
      };
      if (ln.kind === 'main') mainFeatures.push(feat);
      else if (ln.kind === 'alt') altFeatures.push(feat);
      else if (ln.kind === 'wristband') wbFeatures.push(feat);
      else if (ln.kind === 'watermark') {
        wmFeatures.push(feat);
        if (ln.coordinates.length >= 2) {
          const p1 = ln.coordinates[ln.coordinates.length - 2];
          const p2 = ln.coordinates[ln.coordinates.length - 1];
          const dE = (p2[0] - p1[0]) * Math.cos((p2[1] * Math.PI) / 180);
          const dN = p2[1] - p1[1];
          const bearingDeg = (Math.atan2(dE, dN) * 180) / Math.PI;
          wmTipFeatures.push({
            type: 'Feature',
            properties: {
              category: cat.category,
              color: cat.color,
              rotate: bearingDeg - 90,
            },
            geometry: {
              type: 'Point',
              coordinates: p2,
            },
          });
        }
      }
      else extFeatures.push(feat);
    }

    for (const lm of cat.landmarks) {
      labelFeatures.push({
        type: 'Feature',
        properties: {
          category: cat.category,
          color: lm.color ?? cat.color,
          kind: lm.kind,
          text: lm.name,
        },
        geometry: {
          type: 'Point',
          coordinates: lm.coordinates,
        },
      });
    }
  }

  return {
    ...json,
    categories: activeCategories,
    areas: { type: 'FeatureCollection', features: areaFeatures },
    mainFlows: { type: 'FeatureCollection', features: mainFeatures },
    altFlows: { type: 'FeatureCollection', features: altFeatures },
    extensionFlows: { type: 'FeatureCollection', features: extFeatures },
    watermarkFlows: { type: 'FeatureCollection', features: wmFeatures },
    watermarkTips: { type: 'FeatureCollection', features: wmTipFeatures },
    wristbandZones: { type: 'FeatureCollection', features: wbFeatures },
    labels: { type: 'FeatureCollection', features: labelFeatures },
  };
}

export const C109_QUEUE_DATASET: QueueEventDataset = buildDataset(rawC109 as QueueEventJson);
