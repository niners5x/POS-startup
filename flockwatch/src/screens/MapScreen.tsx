import { useNavigation } from '@react-navigation/native';
import * as Location from 'expo-location';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';

import { useCameras } from '../context/CameraContext';
import { fetchAlprCameras } from '../lib/overpass';
import type { MapViewport } from '../types/camera';

const INITIAL_REGION: Region = {
  latitude: 37.7749,
  longitude: -122.4194,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

const REGION_QUERY_DEBOUNCE_MS = 600;

function regionToViewport(region: Region): MapViewport {
  return {
    north: region.latitude + region.latitudeDelta / 2,
    south: region.latitude - region.latitudeDelta / 2,
    east: region.longitude + region.longitudeDelta / 2,
    west: region.longitude - region.longitudeDelta / 2,
  };
}

export default function MapScreen() {
  const navigation = useNavigation<any>();
  const { cameras, setOsmCameras, refreshReportedCameras } = useCameras();
  const [region, setRegion] = useState<Region>(INITIAL_REGION);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);

  const queryViewport = useCallback(async (viewport: MapViewport) => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    try {
      const osmCameras = await fetchAlprCameras(viewport);
      if (requestId === requestIdRef.current) {
        setOsmCameras(osmCameras);
      }
    } catch (err) {
      console.warn('Overpass query failed:', err);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [setOsmCameras]);

  useEffect(() => {
    refreshReportedCameras();
  }, [refreshReportedCameras]);

  useEffect(() => {
    (async () => {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') {
        const req = await Location.requestForegroundPermissionsAsync();
        if (req.status !== 'granted') return;
      }
      const position = await Location.getCurrentPositionAsync({});
      const nextRegion: Region = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      };
      setRegion(nextRegion);
      queryViewport(regionToViewport(nextRegion));
    })();
  }, [queryViewport]);

  const onRegionChangeComplete = useCallback(
    (nextRegion: Region) => {
      setRegion(nextRegion);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        queryViewport(regionToViewport(nextRegion));
      }, REGION_QUERY_DEBOUNCE_MS);
    },
    [queryViewport]
  );

  return (
    <View style={styles.container}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={INITIAL_REGION}
        onRegionChangeComplete={onRegionChangeComplete}
        showsUserLocation
        showsMyLocationButton
      >
        {cameras.map((camera) => (
          <Marker
            key={camera.id}
            coordinate={{ latitude: camera.latitude, longitude: camera.longitude }}
            title={camera.source === 'osm' ? 'ALPR camera (OSM)' : 'Reported camera'}
            description={camera.label}
            pinColor={camera.source === 'osm' ? '#1F6FEB' : '#E05D44'}
          />
        ))}
      </MapView>

      {loading && (
        <View style={styles.loadingBadge}>
          <ActivityIndicator color="#fff" size="small" />
        </View>
      )}

      <Pressable
        style={styles.reportButton}
        onPress={() =>
          navigation.navigate('ReportCamera', {
            latitude: region.latitude,
            longitude: region.longitude,
          })
        }
      >
        <Text style={styles.reportButtonText}>Report camera</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingBadge: {
    position: 'absolute',
    top: 56,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  reportButton: {
    position: 'absolute',
    bottom: 32,
    alignSelf: 'center',
    backgroundColor: '#1F6FEB',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 28,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  reportButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
});
