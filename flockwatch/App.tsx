import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { CameraProvider, useCameras } from './src/context/CameraContext';
import { useGeofenceSync } from './src/hooks/useGeofenceSync';
import RootNavigator from './src/navigation/RootNavigator';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function GeofenceSync() {
  const { cameras } = useCameras();
  useGeofenceSync(cameras);

  useEffect(() => {
    Notifications.requestPermissionsAsync();
    if (Platform.OS === 'android') {
      Notifications.setNotificationChannelAsync('default', {
        name: 'Camera alerts',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
  }, []);

  return null;
}

export default function App() {
  return (
    <CameraProvider>
      <GeofenceSync />
      <RootNavigator />
    </CameraProvider>
  );
}
