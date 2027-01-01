import type { FeatureCollection, Point, Polygon } from 'geojson';
import rawCosplay from './c109.json';

export type CosplayItemKind = 'area' | 'changing';
export type CosplayConfidence = 'official' | 'experienced' | 'memory' | 'report';

export interface CosplayItemData {
  id: string;
  kind: CosplayItemKind;
  name: string;
  shortLabel: string;
  color: string;
  hoursDay12: string;
  hoursDay3: string;
  floorOrLocation: string;
  genderInfo: string;
  sourceLabel: string;
  sourceDate: string;
  confidence: CosplayConfidence;
  confirmedItems: string[];
  unconfirmedItems: string[];
  notes: string[];
  center: [number, number];
  polygon?: [number, number][][];
}

export interface CosplayEventJson {
  eventId: string;
  title: string;
  versionDate: string;
  sourceLabel: string;
  sourceDate: string;
  globalNotice: string;
  items: CosplayItemData[];
}

export interface CosplayEventDataset extends CosplayEventJson {
  areas: FeatureCollection<Polygon>;
  labels: FeatureCollection<Point>;
}

function buildDataset(json: CosplayEventJson): CosplayEventDataset {
  const areaFeatures: FeatureCollection<Polygon>['features'] = [];
  const labelFeatures: FeatureCollection<Point>['features'] = [];

  for (const item of json.items) {
    if (item.polygon) {
      areaFeatures.push({
        type: 'Feature',
        properties: {
          id: item.id,
          kind: item.kind,
          color: item.color,
          name: item.name,
        },
        geometry: {
          type: 'Polygon',
          coordinates: item.polygon,
        },
      });
    }
    labelFeatures.push({
      type: 'Feature',
      properties: {
        id: item.id,
        kind: item.kind,
        color: item.color,
        text: item.shortLabel,
      },
      geometry: {
        type: 'Point',
        coordinates: item.center,
      },
    });
  }

  return {
    ...json,
    areas: { type: 'FeatureCollection', features: areaFeatures },
    labels: { type: 'FeatureCollection', features: labelFeatures },
  };
}

export const C109_COSPLAY_DATASET: CosplayEventDataset = buildDataset(rawCosplay as CosplayEventJson);
