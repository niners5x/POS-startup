import { useNavigation, useRoute } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useCameras } from '../context/CameraContext';
import { CAMERA_PHOTOS_BUCKET, REPORTED_CAMERAS_TABLE, supabase } from '../lib/supabase';

type RouteParams = { latitude: number; longitude: number };

export default function ReportCameraScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { latitude: initialLat, longitude: initialLng } = (route.params ?? {}) as RouteParams;

  const [coords, setCoords] = useState({ latitude: initialLat, longitude: initialLng });
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { addReportedCamera } = useCameras();

  const pickFromLibrary = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Photo library access is required to attach a photo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.6,
    });
    if (!result.canceled) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Camera access is required to take a photo.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.6 });
    if (!result.canceled) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const useCurrentLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Location access is required to use your current position.');
      return;
    }
    const position = await Location.getCurrentPositionAsync({});
    setCoords({ latitude: position.coords.latitude, longitude: position.coords.longitude });
  };

  const submit = async () => {
    if (!photoUri) {
      Alert.alert('Photo required', 'Please attach a photo of the camera.');
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch(photoUri);
      const blob = await response.blob();
      const fileName = `report-${Date.now()}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from(CAMERA_PHOTOS_BUCKET)
        .upload(fileName, blob, { contentType: 'image/jpeg' });
      if (uploadError) throw uploadError;

      const { data: inserted, error: insertError } = await supabase
        .from(REPORTED_CAMERAS_TABLE)
        .insert({
          latitude: coords.latitude,
          longitude: coords.longitude,
          photo_path: fileName,
          notes: notes.trim() || null,
        })
        .select('id')
        .single();
      if (insertError) throw insertError;

      const publicUrl = supabase.storage.from(CAMERA_PHOTOS_BUCKET).getPublicUrl(fileName).data.publicUrl;
      addReportedCamera({
        id: `reported-${inserted.id}`,
        source: 'reported',
        latitude: coords.latitude,
        longitude: coords.longitude,
        label: notes.trim() || 'Reported camera',
        photoUrl: publicUrl,
      });

      navigation.goBack();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      Alert.alert('Failed to submit report', message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.label}>Photo</Text>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={styles.preview} />
      ) : (
        <View style={styles.previewPlaceholder}>
          <Text style={styles.placeholderText}>No photo selected</Text>
        </View>
      )}
      <View style={styles.row}>
        <Pressable style={styles.secondaryButton} onPress={takePhoto}>
          <Text style={styles.secondaryButtonText}>Take photo</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={pickFromLibrary}>
          <Text style={styles.secondaryButtonText}>Choose from library</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Location</Text>
      <Text style={styles.coordsText}>
        {coords.latitude.toFixed(6)}, {coords.longitude.toFixed(6)}
      </Text>
      <Pressable style={styles.secondaryButton} onPress={useCurrentLocation}>
        <Text style={styles.secondaryButtonText}>Use my current location</Text>
      </Pressable>

      <Text style={styles.label}>Notes (optional)</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. mounted on traffic signal pole"
        value={notes}
        onChangeText={setNotes}
        multiline
      />

      <Pressable style={styles.submitButton} onPress={submit} disabled={submitting}>
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>Submit report</Text>}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, gap: 8 },
  label: { fontSize: 14, fontWeight: '600', marginTop: 12, color: '#333' },
  preview: { width: '100%', height: 220, borderRadius: 12, backgroundColor: '#eee' },
  previewPlaceholder: {
    width: '100%',
    height: 220,
    borderRadius: 12,
    backgroundColor: '#eee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: { color: '#888' },
  row: { flexDirection: 'row', gap: 8, marginTop: 8 },
  coordsText: { fontSize: 14, color: '#555', marginBottom: 8 },
  secondaryButton: {
    flex: 1,
    backgroundColor: '#f0f2f5',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  secondaryButtonText: { color: '#1F6FEB', fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 10,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  submitButton: {
    marginTop: 24,
    marginBottom: 40,
    backgroundColor: '#1F6FEB',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButtonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
