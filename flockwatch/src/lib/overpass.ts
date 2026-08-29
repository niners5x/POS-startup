import type { CameraNode, MapViewport } from '../types/camera';

const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter';

// man_made=surveillance + surveillance:type=ALPR is the OSM tagging scheme
// for automatic license plate reader cameras.
// https://wiki.openstreetmap.org/wiki/Tag:man_made%3Dsurveillance
function buildQuery({ south, west, north, east }: MapViewport): string {
  return `[out:json][timeout:25];
node["man_made"="surveillance"]["surveillance:type"="ALPR"](${south},${west},${north},${east});
out body;`;
}

export async function fetchAlprCameras(
  viewport: MapViewport,
  signal?: AbortSignal
): Promise<CameraNode[]> {
  const response = await fetch(OVERPASS_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: buildQuery(viewport),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Overpass API request failed: ${response.status}`);
  }

  const data: { elements: Array<{ id: number; lat: number; lon: number; tags?: Record<string, string> }> } =
    await response.json();

  return data.elements.map((el) => ({
    id: `osm-${el.id}`,
    source: 'osm' as const,
    latitude: el.lat,
    longitude: el.lon,
    label: el.tags?.operator ?? el.tags?.['surveillance:type'] ?? 'ALPR camera',
  }));
}
