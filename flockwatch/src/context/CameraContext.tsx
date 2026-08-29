import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

import { supabase, REPORTED_CAMERAS_TABLE, CAMERA_PHOTOS_BUCKET } from '../lib/supabase';
import type { CameraNode } from '../types/camera';

interface CameraContextValue {
  /** All cameras currently known to the app: OSM ALPR nodes + user reports. */
  cameras: CameraNode[];
  setOsmCameras: (cameras: CameraNode[]) => void;
  addReportedCamera: (camera: CameraNode) => void;
  refreshReportedCameras: () => Promise<void>;
}

const CameraContext = createContext<CameraContextValue | undefined>(undefined);

export function CameraProvider({ children }: { children: React.ReactNode }) {
  const [osmCameras, setOsmCameras] = useState<CameraNode[]>([]);
  const [reportedCameras, setReportedCameras] = useState<CameraNode[]>([]);

  const addReportedCamera = useCallback((camera: CameraNode) => {
    setReportedCameras((prev) => [camera, ...prev.filter((c) => c.id !== camera.id)]);
  }, []);

  const refreshReportedCameras = useCallback(async () => {
    const { data, error } = await supabase
      .from(REPORTED_CAMERAS_TABLE)
      .select('id, latitude, longitude, photo_path, notes')
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) {
      console.warn('Failed to refresh reported cameras:', error.message);
      return;
    }

    setReportedCameras(
      (data ?? []).map((row) => ({
        id: `reported-${row.id}`,
        source: 'reported' as const,
        latitude: row.latitude,
        longitude: row.longitude,
        label: row.notes ?? 'Reported camera',
        photoUrl: supabase.storage.from(CAMERA_PHOTOS_BUCKET).getPublicUrl(row.photo_path).data.publicUrl,
      }))
    );
  }, []);

  const cameras = useMemo(() => [...osmCameras, ...reportedCameras], [osmCameras, reportedCameras]);

  const value = useMemo(
    () => ({ cameras, setOsmCameras, addReportedCamera, refreshReportedCameras }),
    [cameras, addReportedCamera, refreshReportedCameras]
  );

  return <CameraContext.Provider value={value}>{children}</CameraContext.Provider>;
}

export function useCameras(): CameraContextValue {
  const ctx = useContext(CameraContext);
  if (!ctx) {
    throw new Error('useCameras must be used within a CameraProvider');
  }
  return ctx;
}
