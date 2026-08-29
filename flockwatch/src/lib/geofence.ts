import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';

import type { CameraNode } from '../types/camera';

export const GEOFENCE_TASK_NAME = 'flockwatch-camera-geofence';
export const CAMERA_GEOFENCE_RADIUS_METERS = 150;

// iOS caps concurrent monitored regions at 20; Android is far more generous
// but we use the same cap everywhere so behavior is consistent cross-platform.
const MAX_MONITORED_REGIONS = 20;

// Must be registered at module scope so the OS can wake the app into this
// task even when it isn't running in the foreground.
TaskManager.defineTask(GEOFENCE_TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.warn('Geofencing task error:', error.message);
    return;
  }
  const { eventType, region } = (data ?? {}) as {
    eventType?: Location.GeofencingEventType;
    region?: Location.LocationRegion;
  };

  if (eventType === Location.GeofencingEventType.Enter && region) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Camera nearby',
        body: `You are within ${CAMERA_GEOFENCE_RADIUS_METERS}m of a reported ALPR/surveillance camera.`,
        data: { regionId: region.identifier },
      },
      trigger: null,
    });
  }
});

function haversineMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

export async function requestLocationPermissions(): Promise<boolean> {
  const foreground = await Location.requestForegroundPermissionsAsync();
  if (foreground.status !== 'granted') {
    return false;
  }
  const background = await Location.requestBackgroundPermissionsAsync();
  return background.status === 'granted';
}

/**
 * (Re)configures OS-level geofences around the cameras nearest to `center`.
 * Call this whenever the known camera list or the user's location changes
 * meaningfully -- it replaces any previously monitored regions.
 */
export async function syncCameraGeofences(
  cameras: CameraNode[],
  center: { latitude: number; longitude: number }
): Promise<void> {
  const hasStarted = await Location.hasStartedGeofencingAsync(GEOFENCE_TASK_NAME).catch(() => false);

  if (cameras.length === 0) {
    if (hasStarted) {
      await Location.stopGeofencingAsync(GEOFENCE_TASK_NAME);
    }
    return;
  }

  const nearest = [...cameras]
    .sort((a, b) => haversineMeters(center, a) - haversineMeters(center, b))
    .slice(0, MAX_MONITORED_REGIONS);

  const regions: Location.LocationRegion[] = nearest.map((camera) => ({
    identifier: camera.id,
    latitude: camera.latitude,
    longitude: camera.longitude,
    radius: CAMERA_GEOFENCE_RADIUS_METERS,
    notifyOnEnter: true,
    notifyOnExit: false,
  }));

  await Location.startGeofencingAsync(GEOFENCE_TASK_NAME, regions);
}

export async function stopCameraGeofencing(): Promise<void> {
  const hasStarted = await Location.hasStartedGeofencingAsync(GEOFENCE_TASK_NAME).catch(() => false);
  if (hasStarted) {
    await Location.stopGeofencingAsync(GEOFENCE_TASK_NAME);
  }
}
