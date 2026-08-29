import * as Location from 'expo-location';
import { useEffect, useRef } from 'react';

import { requestLocationPermissions, syncCameraGeofences } from '../lib/geofence';
import type { CameraNode } from '../types/camera';

/**
 * Keeps the OS-level geofences (150m radius around the nearest cameras) in
 * sync with the current camera list. Background location permission is
 * requested once; if the user declines, geofencing simply stays off.
 */
export function useGeofenceSync(cameras: CameraNode[]) {
  const permissionGrantedRef = useRef<boolean | null>(null);
  const syncingRef = useRef(false);

  useEffect(() => {
    if (cameras.length === 0) return;

    let cancelled = false;
    (async () => {
      if (syncingRef.current) return;
      syncingRef.current = true;
      try {
        if (permissionGrantedRef.current === null) {
          permissionGrantedRef.current = await requestLocationPermissions();
        }
        if (!permissionGrantedRef.current || cancelled) return;

        const position =
          (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({}));
        if (cancelled) return;

        await syncCameraGeofences(cameras, {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      } catch (err) {
        console.warn('Failed to sync camera geofences:', err);
      } finally {
        syncingRef.current = false;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [cameras]);
}
