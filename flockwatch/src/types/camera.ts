export type CameraSource = 'osm' | 'reported';

export interface CameraNode {
  id: string;
  source: CameraSource;
  latitude: number;
  longitude: number;
  /** Free-form label, e.g. an OSM operator tag or user-submitted notes. */
  label?: string;
  photoUrl?: string;
}

export interface MapViewport {
  north: number;
  south: number;
  east: number;
  west: number;
}
