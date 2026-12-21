# MASTER PROMPT — TRACKLY
## Advanced Real-Time GPS Tracking, Monitoring & Location Sharing Application

Build a complete, production-oriented Android GPS tracking and real-time location-sharing application called **TRACKLY**.

The application must continuously detect the device owner's geographical location, monitor movement, store location history, and automatically transmit live location updates to explicitly authorized recipients.

The application must combine reliable GPS functionality, efficient background location services, secure real-time communication, and a distinctive Neo-Brutalism user interface.

This must be a fully functional application, not merely a visual prototype.

---

# 1. PROJECT OVERVIEW

### Main Objectives

Build an advanced personal GPS monitoring system with the following capabilities:

- Continuous GPS location detection.
- Real-time location monitoring.
- Automatic location transmission.
- Background GPS tracking.
- Live movement visualization.
- Location history and timeline.
- Multiple authorized location recipients.
- Real-time synchronization.
- Geofencing and location alerts.
- Battery-efficient location tracking.
- Secure location-sharing management.

### Core Operating Principles

The application must:

1. Detect the owner's current geographical position.
2. Update GPS coordinates automatically.
3. Monitor changes in geographical position.
4. Send location updates to authorized recipients.
5. Display live location on an interactive map.
6. Store location history locally and remotely.
7. Continue permitted tracking operations in the background.
8. Recover gracefully from temporary network or GPS interruptions.

Tracking must always be transparent, permission-based, and controlled by the device owner.

---

# 2. CONTINUOUS GPS LOCATION DETECTION

Implement a reliable GPS acquisition system.

### Location Data

Collect the following information:

- Latitude.
- Longitude.
- GPS accuracy.
- Altitude.
- Current speed.
- Movement direction.
- Heading.
- Timestamp.
- Battery percentage.
- Location provider.
- Network connectivity status.

### GPS Functionality

- Automatically detect the device's geographical position.
- Continuously update coordinates according to configured intervals.
- Detect movement and stationary states.
- Calculate distance traveled.
- Calculate approximate travel duration.
- Detect significant changes in geographical position.
- Support GPS, Wi-Fi, and cellular positioning.
- Display GPS accuracy in meters.
- Handle unavailable GPS signals.
- Detect stale or outdated location data.
- Automatically resume location acquisition when permitted.

Use Android Fused Location Provider for location acquisition.

Never generate fake coordinates in production mode.

---

# 3. BACKGROUND GPS MONITORING SERVICE

The application must support background location monitoring.

Tracking should continue when:

- The application is minimized.
- The user opens another application.
- The screen is turned off.
- The device is locked.
- The application is running in the background.

### Technical Requirements

Implement:

- Android Foreground Service.
- Persistent tracking notification.
- Fused Location Provider.
- Background location permission handling.
- Notification permission handling.
- Battery optimization management.
- Network reconnection handling.
- Service lifecycle management.
- Graceful recovery after interruptions.

### Persistent Notification

When tracking is active, display a persistent Android notification containing:

- TRACKLY is actively monitoring location.
- Current tracking status.
- Last location update.
- Quick action to open the application.
- Quick action to stop tracking.

### Important Reliability Requirements

Do not falsely promise uninterrupted tracking.

Handle Android restrictions, force-stopping, device shutdown, revoked permissions, and manufacturer-specific battery management appropriately.

Never hide the foreground service or tracking notification.

---

# 4. LIVE GPS MONITORING DASHBOARD

Create a real-time GPS monitoring dashboard.

### Dashboard Information

Display:

- Current GPS status.
- Current latitude and longitude.
- Current speed.
- GPS accuracy.
- Current altitude.
- Battery percentage.
- Internet connectivity.
- Last location update.
- Last successful transmission.
- Active sharing recipients.

### Tracking States

Implement three primary states:

**ACTIVE**
- GPS monitoring enabled.
- Location updates running.
- Location transmission enabled when sharing is active.

**PAUSED**
- Location monitoring temporarily stopped.
- No new location transmission.

**OFFLINE**
- Device cannot currently communicate with the server.
- Last known location remains visible with its timestamp.
- Automatically synchronize when connectivity returns.

Clearly distinguish an offline device from a device that has stopped tracking.

---

# 5. REAL-TIME INTERACTIVE MAP

Integrate a reliable mapping solution.

Preferred technologies:

- Google Maps SDK.
- MapLibre.
- OpenStreetMap.

### Map Features

- Display current geographical position.
- Real-time location marker.
- Movement direction indicator.
- GPS accuracy circle.
- Current movement trail.
- Historical route visualization.
- Automatic map following.
- Zoom controls.
- Map navigation.
- Recenter current location.
- Display last known position.
- Distinguish current and historical locations.

### Movement Visualization

When the device moves:

1. Receive new GPS coordinates.
2. Validate the location accuracy.
3. Update the current location marker.
4. Draw the movement path.
5. Calculate the distance traveled.
6. Update speed and movement information.
7. Synchronize the new position with the backend.

Avoid displaying inaccurate GPS jumps as legitimate movement.

---

# 6. AUTOMATIC LOCATION SENDER

Implement an automatic GPS location transmission system.

The application must automatically transmit location updates to authorized recipients.

### Configurable Transmission Intervals

Allow users to select:

- Every 5 seconds.
- Every 10 seconds.
- Every 30 seconds.
- Every 1 minute.
- Every 5 minutes.

Actual update frequency must respect Android background execution restrictions.

### Automatic Transmission Logic

- Send updates when significant movement occurs.
- Support periodic updates.
- Detect stationary conditions.
- Reduce unnecessary transmissions.
- Automatically retry failed requests.
- Synchronize pending updates when connectivity returns.
- Prevent duplicate submissions.
- Maintain transmission timestamps.
- Display transmission status.
- Handle temporary network interruptions.

### Transmission Status

Display:

- Sending.
- Successfully transmitted.
- Failed.
- Waiting for connection.
- Last successful transmission.

### Location Transmission Payload

Each transmission should contain:

- User identifier.
- Latitude.
- Longitude.
- Accuracy.
- Speed.
- Heading.
- Altitude.
- Timestamp.
- Battery percentage.

Never expose authentication credentials or private access tokens in location payloads.

---

# 7. LOCATION RECIPIENT MANAGEMENT

Implement a secure recipient management system.

### Features

- Add authorized recipients.
- Remove recipients.
- Generate private sharing invitations.
- Accept or reject sharing invitations.
- View active sharing sessions.
- Enable or disable individual recipients.
- Set sharing expiration times.
- Revoke access immediately.
- Display recipient authorization status.

### Permission System

Recipients must authenticate before accessing location information.

Only explicitly authorized recipients can access shared coordinates.

The device owner must be able to see exactly who can access their location.

No public location endpoints or unrestricted location-sharing links.

---

# 8. MULTI-DEVICE LOCATION MONITORING

Support monitoring multiple devices when each device owner has explicitly authorized sharing.

### Features

- Display authorized devices.
- Show device online/offline status.
- Display last known location.
- Show last synchronization timestamp.
- Display device battery level.
- Open an individual device's live map.
- Switch between authorized devices.
- Revoke access to individual devices.

Each device must independently grant the required location permissions.

---

# 9. LOCATION HISTORY AND TIMELINE

Implement a comprehensive location history system.

### History Features

- Store previous GPS coordinates.
- Record movement timestamps.
- Display historical routes.
- Display departure and arrival times when reliably detected.
- Calculate approximate distance traveled.
- Display movement duration.
- Filter history by date.
- View daily activity.
- View weekly activity.
- View monthly activity.
- Replay previous journeys.

### Timeline Interface

Create a chronological timeline containing:

- Recorded location.
- Timestamp.
- Coordinates.
- Speed.
- Distance traveled.
- Movement status.

### Data Management

- Store data locally using Room Database.
- Synchronize data with Firebase.
- Support offline history access.
- Allow users to delete their location history.
- Allow exporting personal location history to CSV or JSON.

Implement configurable data-retention policies.

---

# 10. SMART GEOFENCING SYSTEM

Implement an optional geofencing feature.

Users can define their own geographical boundaries.

### Features

- Create custom geographical zones.
- Configure zone radius.
- Display zones on the map.
- Detect entry into a zone.
- Detect exit from a zone.
- Enable or disable individual zones.
- Set notification preferences.

### Notifications

Examples:

- Entered designated area.
- Exited designated area.
- GPS tracking started.
- GPS tracking stopped.
- Location successfully transmitted.
- Internet connection lost.
- Internet connection restored.
- GPS signal unavailable.
- Battery critically low.
- Location-sharing session expired.

Geofencing notifications must be delivered only according to configured permissions and sharing preferences.

---

# 11. BATTERY AND PERFORMANCE OPTIMIZATION

Battery efficiency is a major requirement.

Implement adaptive GPS tracking.

### Optimization Logic

- Use high-accuracy GPS when necessary.
- Reduce update frequency when stationary.
- Increase update frequency when significant movement occurs.
- Avoid unnecessary network transmissions.
- Batch location updates when appropriate.
- Reduce unnecessary database writes.
- Avoid continuous excessive CPU usage.
- Manage background service resources efficiently.

### Tracking Profiles

**HIGH ACCURACY**
- Prioritize precise location updates.
- Higher battery consumption.

**BALANCED**
- Balance accuracy and battery consumption.
- Recommended default mode.

**BATTERY SAVER**
- Reduce location update frequency.
- Prioritize battery efficiency.

Display the selected tracking profile in the dashboard.

---

# 12. SECURITY AND PRIVACY ARCHITECTURE

Location information is highly sensitive.

Implement strong security measures.

### Security Requirements

- Firebase Authentication.
- Secure user sessions.
- HTTPS communication.
- Firebase Security Rules.
- User-based access control.
- Authorized recipient validation.
- Expiring sharing sessions.
- Protection against unauthorized access.
- Secure token management.
- Private database collections.
- User-controlled location-sharing permissions.
- Secure deletion of personal location data.

### Privacy Requirements

- Never secretly track another person.
- Never bypass Android permissions.
- Never hide tracking notifications.
- Never transmit location without appropriate authorization.
- Provide clear tracking indicators.
- Allow users to pause tracking.
- Allow users to stop location sharing immediately.
- Allow users to revoke recipients.
- Clearly display when another account can access their location.

---

# 13. TECHNICAL ARCHITECTURE

Build using the following recommended technology stack.

### Platform

- Android Native.
- Kotlin.
- Jetpack Compose.

### Location Services

- Google Fused Location Provider.
- Android Foreground Service.
- Android Geofencing API.

### Backend

- Firebase Authentication.
- Firebase Realtime Database or Cloud Firestore.
- Firebase Cloud Messaging.

Use Realtime Database for frequent live-location updates when appropriate.

Use Firestore for user profiles, sharing permissions, device metadata, and historical records when appropriate.

### Local Storage

- Room Database.
- DataStore Preferences.

### Architecture

- MVVM.
- Repository Pattern.
- Kotlin Coroutines.
- StateFlow.
- Dependency Injection using Hilt.

### Application Structure

Separate the project into logical modules:

1. Authentication.
2. Location Services.
3. Background Tracking.
4. Live Map.
5. Location Sender.
6. Recipient Management.
7. Location History.
8. Geofencing.
9. Notifications.
10. Settings.
11. Database.
12. Backend Integration.

Keep the architecture modular and maintainable.

---

# 14. NEO-BRUTALISM DESIGN SYSTEM

This is a mandatory visual direction.

The entire application must use a consistent, premium Neo-Brutalism design language.

Do not use:

- Glassmorphism.
- Neumorphism.
- Soft floating shadows.
- Excessive gradients.
- Generic Material Design layouts.
- Conventional rounded SaaS dashboard aesthetics.

The interface must feel bold, expressive, geometric, functional, and instantly recognizable.

## 14.1 COLOR PALETTE

### Primary Theme

- Background: #F5F0E8 — Warm Off-White.
- Primary: #DFFF00 — Electric Lime.
- Secondary: #FF5A36 — Vibrant Orange.
- Accent: #A78BFA — Electric Lavender.
- Text: #111111 — Near Black.
- Surface: #FFFFFF — White.
- Border: #111111 — Black.

### Dark Theme

- Background: #111111.
- Surface: #202020.
- Text: #FFFFFF.
- Primary Accent: #DFFF00.
- Secondary Accent: #FF5A36.
- Border: #FFFFFF.

Use colors consistently and strategically.

Electric Lime represents active tracking.

Orange represents warnings, errors, and stop actions.

Lavender represents secondary information and additional features.

## 14.2 VISUAL CHARACTERISTICS

Implement:

- Thick 2px–4px borders.
- Hard offset shadows.
- Square or slightly rounded corners.
- Oversized bold headings.
- Uppercase section labels.
- Large numerical displays.
- Asymmetric card compositions.
- Strong contrasting buttons.
- Geometric visual elements.
- Solid color blocks.
- Bold dividers.
- High-contrast status indicators.

Use hard shadows such as:

`box-shadow: 5px 5px 0px #111111;`

Avoid blurred shadows.

## 14.3 TYPOGRAPHY

Recommended fonts:

- Space Grotesk.
- Space Mono.
- Archivo Black.
- IBM Plex Mono.

Typography hierarchy:

- Large bold dashboard headings.
- Monospaced GPS coordinates.
- Oversized speed and distance values.
- Compact uppercase metadata.
- Bold navigation labels.

Coordinates and technical information should use monospaced typography for readability.

## 14.4 DASHBOARD LAYOUT

Create an expressive dashboard with the following structure.

### HEADER

Display:

- TRACKLY logo.
- GPS connection status.
- Notification indicator.
- User profile.

### MAIN TRACKING CARD

Create a prominent Electric Lime card.

Display:

- LIVE TRACKING.
- Animated status indicator.
- Current latitude.
- Current longitude.
- Last location update.
- Tracking duration.

Use thick black borders and hard offset shadows.

### LOCATION METRICS

Create separate metric cards:

- CURRENT SPEED.
- GPS ACCURACY.
- BATTERY LEVEL.
- ALTITUDE.

Use oversized numerical values and bold labels.

### LIVE MAP PREVIEW

Display:

- Interactive map.
- Current location marker.
- Movement trail.
- Map navigation controls.

### TRANSMISSION CARD

Display:

- Transmission status.
- Authorized recipients.
- Last successful transmission.
- Internet connection status.

## 14.5 LIVE MAP INTERFACE

Make the interactive map the visual centerpiece.

Requirements:

- Large bordered map container.
- Bold location controls.
- Custom GPS marker.
- Visible movement trail.
- GPS accuracy circle.
- Floating tracking status card.
- Clear active and offline states.

Do not compromise map readability for visual decoration.

## 14.6 BUTTON DESIGN

All interactive buttons must follow Neo-Brutalism principles.

Characteristics:

- Thick black borders.
- Hard offset shadows.
- Bold uppercase text.
- High-contrast backgrounds.
- Clear pressed states.
- Physical displacement animation.

### START TRACKING

- Electric Lime background.
- Black typography.
- Thick black border.
- Hard offset shadow.

### STOP TRACKING

- Vibrant Orange background.
- Black typography.
- Strong visual emphasis.

### PAUSE TRACKING

- Lavender background.
- Black typography.

Buttons must have actual functionality.

## 14.7 NAVIGATION

Create a bold bottom navigation bar.

Navigation items:

1. DASHBOARD.
2. LIVE MAP.
3. HISTORY.
4. RECIPIENTS.
5. SETTINGS.

Use recognizable icons, thick separators, and strong active states.

## 14.8 MICRO-INTERACTIONS

Implement:

- Button press animations.
- GPS status transitions.
- Location marker movement.
- Real-time metric updates.
- Animated transmission indicators.
- Loading states.
- Error states.
- Smooth navigation transitions.

Keep animations lightweight.

## 14.9 RESPONSIVE DESIGN

Ensure proper layouts across:

- Small Android phones.
- Standard Android phones.
- Large Android phones.
- Android tablets.

Maintain readability, accessible controls, and consistent spacing.

---

# 15. APPLICATION SCREENS

Build the following complete screens.

### SCREEN 1 — DASHBOARD

Display current GPS information, tracking status, location metrics, transmission status, and map preview.

### SCREEN 2 — LIVE MAP

Display an interactive real-time GPS map, movement trail, coordinates, accuracy, and speed.

### SCREEN 3 — LOCATION HISTORY

Display previous journeys, daily timeline, route replay, and historical GPS records.

### SCREEN 4 — RECIPIENTS

Display authorized users, active sharing sessions, invitations, and access management.

### SCREEN 5 — SETTINGS

Display tracking preferences, GPS intervals, battery profiles, privacy controls, notification settings, and data management.

### SCREEN 6 — AUTHENTICATION

Implement:

- Sign in.
- Sign up.
- Password recovery.
- Firebase authentication.
- User profile creation.

### SCREEN 7 — PERMISSION ONBOARDING

Create a clear onboarding flow explaining:

- Foreground location access.
- Background location access.
- Notification permissions.
- Battery optimization settings.
- Location-sharing consent.

Do not start tracking before the required permissions and user consent have been obtained.

---

# 16. ERROR HANDLING AND EDGE CASES

Handle:

- GPS disabled.
- Location permission denied.
- Background location permission denied.
- Internet disconnected.
- Firebase unavailable.
- Device battery critically low.
- Invalid GPS accuracy.
- Stale location updates.
- Authentication expiration.
- Unauthorized recipient access.
- Database synchronization failure.
- Application process termination.
- Android background restrictions.

Provide clear error messages and recovery instructions.

Never display outdated coordinates as if they were current.

---

# 17. DEVELOPMENT AND IMPLEMENTATION REQUIREMENTS

Build the actual working application.

Do not stop after creating the visual interface.

Implement:

- Real GPS acquisition.
- Real background location monitoring.
- Real location transmission.
- Real-time database synchronization.
- Real interactive map integration.
- Real location history persistence.
- Real recipient authentication.
- Real access control.
- Real notification functionality.
- Functional settings.
- Complete navigation.

Use clean, reusable, modular code.

Avoid unnecessary dependencies.

Do not hardcode fake tracking data in production.

If Firebase credentials or Google Maps API keys are required, provide clear configuration instructions rather than inventing credentials.

Create a proper Android project structure.

Include:

- Complete source code.
- AndroidManifest configuration.
- Permission handling.
- Firebase integration.
- Database structure.
- Firebase Security Rules.
- Error handling.
- Installation instructions.
- Build instructions.
- Deployment documentation.

---

# 18. FINAL ACCEPTANCE CRITERIA

The application is considered complete only when:

1. The device can obtain real GPS coordinates.
2. The application can display its actual position on a map.
3. Background location tracking works within Android restrictions.
4. The user can start, pause, and stop tracking.
5. Location updates can be transmitted to authorized recipients.
6. Authorized recipients can monitor shared locations.
7. Location history is stored and accessible.
8. Offline synchronization works.
9. Access permissions are properly enforced.
10. The Neo-Brutalism design is consistent across all screens.
11. The application handles GPS and network failures.
12. The application builds and runs on a real Android device.

# FINAL PRODUCT VISION

TRACKLY should become a complete personal GPS monitoring and location-sharing platform.

The application must combine:

- Accurate GPS tracking.
- Reliable background monitoring.
- Automatic location transmission.
- Real-time interactive maps.
- Secure recipient management.
- Historical route tracking.
- Intelligent battery optimization.
- Premium Neo-Brutalism UI.

The final result must look like a professionally designed, production-oriented GPS product rather than a generic GPS demonstration application.

**Prioritize functionality, reliability, privacy, performance, and visual consistency.**