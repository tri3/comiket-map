import type maplibregl from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import offlineBasemapRaw from '../data/offlineBasemap.json';

interface OfflineBasemapData {
  buildings: FeatureCollection;
  parks: FeatureCollection;
  roadsMajor: FeatureCollection;
  roadsMinor: FeatureCollection;
  paths: FeatureCollection;
  rails: FeatureCollection;
}

const basemap = offlineBasemapRaw as unknown as OfflineBasemapData;

export function buildOfflineStyle(mode: 'light' | 'dark'): maplibregl.StyleSpecification {
  const isLight = mode === 'light';

  return {
    version: 8,
    name: isLight ? 'Comiket Offline Light' : 'Comiket Offline Dark',
    sources: {
      'offline-parks': { type: 'geojson', data: basemap.parks, buffer: 16, tolerance: 0.5 },
      'offline-buildings': { type: 'geojson', data: basemap.buildings, buffer: 16, tolerance: 0.5 },
      'offline-paths': { type: 'geojson', data: basemap.paths, buffer: 16, tolerance: 0.5 },
      'offline-roads-minor': { type: 'geojson', data: basemap.roadsMinor, buffer: 16, tolerance: 0.5 },
      'offline-roads-major': { type: 'geojson', data: basemap.roadsMajor, buffer: 16, tolerance: 0.5 },
      'offline-rails': { type: 'geojson', data: basemap.rails, buffer: 16, tolerance: 0.5 },
    },
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': isLight ? '#f4f6f9' : '#0b1120' },
      },
      {
        id: 'offline-parks-fill',
        type: 'fill',
        source: 'offline-parks',
        paint: {
          'fill-color': isLight ? '#dcfce7' : '#0f2922',
          'fill-opacity': 0.85,
        },
      },
      {
        id: 'offline-buildings-fill',
        type: 'fill',
        source: 'offline-buildings',
        paint: {
          'fill-color': isLight ? '#e2e8f0' : '#1e293b',
          'fill-opacity': 0.9,
        },
      },
      {
        id: 'offline-buildings-outline',
        type: 'line',
        source: 'offline-buildings',
        paint: {
          'line-color': isLight ? '#cbd5e1' : '#334155',
          'line-width': 1,
        },
      },
      {
        id: 'offline-paths-line',
        type: 'line',
        source: 'offline-paths',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': isLight ? '#cbd5e1' : '#334155',
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.8, 17, 1.8],
          'line-dasharray': [2, 2],
        },
      },
      {
        id: 'offline-roads-minor-casing',
        type: 'line',
        source: 'offline-roads-minor',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': isLight ? '#cbd5e1' : '#475569',
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 2.5, 17, 6.5],
        },
      },
      {
        id: 'offline-roads-minor-fill',
        type: 'line',
        source: 'offline-roads-minor',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': isLight ? '#ffffff' : '#1e293b',
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 1.5, 17, 4.5],
        },
      },
      {
        id: 'offline-roads-major-casing',
        type: 'line',
        source: 'offline-roads-major',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': isLight ? '#eab308' : '#a16207',
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 4.5, 17, 10.5],
        },
      },
      {
        id: 'offline-roads-major-fill',
        type: 'line',
        source: 'offline-roads-major',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': isLight ? '#fef08a' : '#422006',
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 3.0, 17, 8.0],
        },
      },
      {
        id: 'offline-rails-line',
        type: 'line',
        source: 'offline-rails',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': isLight ? '#94a3b8' : '#64748b',
          'line-width': 1.8,
          'line-dasharray': [4, 3],
        },
      },
    ],
  };
}
