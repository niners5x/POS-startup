# FlockWatch

Expo (TypeScript) app that maps ALPR/surveillance cameras sourced from
OpenStreetMap, lets users report cameras with a photo, and alerts them in
the background when they come within 150m of a known camera.

## Stack

- Expo SDK 57, React Native, TypeScript
- `react-native-maps` for the map + pins
- `expo-location` + `expo-task-manager` for foreground/background location and geofencing
- `expo-notifications` for the proximity alert
- `expo-image-picker` for camera report photos
- Supabase (Postgres + Storage) for user-submitted camera reports
- Overpass API for querying OSM `man_made=surveillance` / `surveillance:type=ALPR` nodes
- `@react-navigation` for the Map / Report Camera screens

## Project layout

```
App.tsx                        # providers + geofence sync
src/
  context/CameraContext.tsx    # combined OSM + reported camera list
  hooks/useGeofenceSync.ts     # keeps OS geofences in sync with cameras
  lib/
    geofence.ts                # TaskManager task + 150m geofencing
    overpass.ts                # Overpass API query for ALPR nodes
    supabase.ts                # Supabase client
  navigation/RootNavigator.tsx
  screens/
    MapScreen.tsx              # map + viewport-based Overpass queries
    ReportCameraScreen.tsx     # photo + lat/lng report form
  types/camera.ts
supabase/schema.sql            # reported_cameras table + storage bucket + RLS
eas.json                       # EAS build profiles (development/preview/production)
```

## Setup

1. Install dependencies:
   ```
   npm install
   ```
2. Create a Supabase project, then run `supabase/schema.sql` in the SQL editor.
   It creates the `reported_cameras` table, RLS policies for anonymous
   insert/read, and a public `camera-photos` storage bucket.
3. Copy `.env.example` to `.env` and fill in your Supabase project URL and
   anon key:
   ```
   cp .env.example .env
   ```
   These are read as `process.env.EXPO_PUBLIC_*` (Expo inlines any
   `EXPO_PUBLIC_`-prefixed var automatically, no extra config needed).
4. `react-native-maps` needs a Google Maps API key on both platforms (iOS
   uses Apple Maps by default in Expo Go, but a Google Maps key is wired up
   in `app.json` for parity/dev-client builds). Set `IOS_GOOGLE_MAPS_API_KEY`
   and `ANDROID_GOOGLE_MAPS_API_KEY` and substitute them into `app.json`
   (or switch to a config plugin / EAS env var driven `app.config.ts` if you
   prefer not to commit them).
5. Run the app:
   ```
   npx expo start
   ```
   Background geofencing and Overpass pins require a development build
   (`expo-dev-client`) or EAS build — they will not fully work in Expo Go on
   recent SDKs since `react-native-maps` and background location require
   native modules.

## How it works

- **Map pins**: `MapScreen` debounces `onRegionChangeComplete`, converts the
  visible region into a bounding box, and POSTs an Overpass QL query for
  `node["man_made"="surveillance"]["surveillance:type"="ALPR"]` within that
  box. Results are merged with user-reported cameras from Supabase.
- **Report camera**: `ReportCameraScreen` captures/picks a photo, uploads it
  to the `camera-photos` Supabase Storage bucket, and inserts a row with the
  lat/lng, photo path, and optional notes into `reported_cameras`.
- **Geofence alerts**: `useGeofenceSync` requests background location
  permission once, then whenever the combined camera list changes it takes
  the nearest cameras to the user's last known position (capped at 20 to
  respect iOS's simultaneous-region limit) and calls
  `Location.startGeofencingAsync` with a 150m radius per camera. The
  `expo-task-manager` task defined in `src/lib/geofence.ts` fires even when
  the app is backgrounded/killed and schedules a local notification on
  entry.

## EAS builds

Three build profiles are defined in `eas.json`: `development` (dev client,
internal distribution), `preview` (internal distribution, e.g. TestFlight
internal / APK), and `production` (app-bundle for Android, store-ready for
iOS, auto-incrementing build number).

```
npx eas login
npx eas build:configure         # links the project, fills in extra.eas.projectId
npx eas env:create --environment development   # repeat for preview/production
                                  # add EXPO_PUBLIC_SUPABASE_URL and
                                  # EXPO_PUBLIC_SUPABASE_ANON_KEY per environment
npx eas build --platform ios --profile development
npx eas build --platform android --profile development
```

Replace `extra.eas.projectId` in `app.json` with the value `eas
build:configure` writes, and update `ios.bundleIdentifier` /
`android.package` if `com.flockwatch.app` isn't available to you.
