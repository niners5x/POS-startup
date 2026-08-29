import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import MapScreen from '../screens/MapScreen';
import ReportCameraScreen from '../screens/ReportCameraScreen';

export type RootStackParamList = {
  Map: undefined;
  ReportCamera: { latitude: number; longitude: number };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Map">
        <Stack.Screen name="Map" component={MapScreen} options={{ title: 'FlockWatch' }} />
        <Stack.Screen
          name="ReportCamera"
          component={ReportCameraScreen}
          options={{ title: 'Report a camera' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
