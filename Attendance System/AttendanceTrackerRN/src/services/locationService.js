import Geolocation from '@react-native-community/geolocation';
import { PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PushNotification from 'react-native-push-notification';

// Office locations with geofence radius (200 meters)
const OFFICE_LOCATIONS = [
  {
    id: 'main_office',
    name: 'Main Office',
    latitude: 12.9705,
    longitude: 80.042806,
    radius: 200, // meters
    address: 'Chennai, Tamil Nadu, India',
  },
  {
    id: 'branch_office',
    name: 'Branch Office',
    latitude: 12.971,
    longitude: 80.043306,
    radius: 200,
    address: 'Chennai Branch, Tamil Nadu, India',
  },
];

// Storage keys
const LOCATION_PERMISSION_KEY = 'location_permission_granted';
const LAST_LOCATION_KEY = 'last_known_location';
const GEOFENCE_STATUS_KEY = 'geofence_status';

class LocationService {
  constructor() {
    this.watchId = null;
    this.isTracking = false;
    this.currentLocation = null;
    this.geofenceStatus = 'outside'; // 'inside', 'outside', 'unknown'
    this.lastGeofenceCheck = null;
    this.onLocationUpdate = null;
    this.onGeofenceChange = null;
    this.initializeNotifications();
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  isTransientProviderError(error) {
    const msg = (error?.message || '').toString().toLowerCase();
    return msg.includes('google play') || msg.includes('service disconnection') || msg.includes('timing out');
  }

  getCurrentPositionOnce(options) {
    return new Promise((resolve, reject) => {
      Geolocation.getCurrentPosition(resolve, reject, options);
    });
  }

  // Initialize push notifications
  initializeNotifications() {
    PushNotification.configure({
      onRegister: function (token) {
        console.log('TOKEN:', token);
      },
      onNotification: function (notification) {
        console.log('NOTIFICATION:', notification);
      },
      permissions: {
        alert: true,
        badge: true,
        sound: true,
      },
      popInitialNotification: true,
      requestPermissions: true,
    });
  }

  // Calculate distance between two coordinates using Haversine formula
  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  }

  // Check if current location is within any office geofence
  checkGeofence(latitude, longitude) {
    for (const office of OFFICE_LOCATIONS) {
      const distance = this.calculateDistance(
        latitude,
        longitude,
        office.latitude,
        office.longitude,
      );

      if (distance <= office.radius) {
        return {
          isInside: true,
          office: office,
          distance: distance,
        };
      }
    }

    return {
      isInside: false,
      office: null,
      distance: null,
    };
  }

  // Request location permissions
  async requestPermissions() {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION,
        ]);

        const fineLocationGranted =
          granted[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
          PermissionsAndroid.RESULTS.GRANTED;
        const coarseLocationGranted =
          granted[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] ===
          PermissionsAndroid.RESULTS.GRANTED;

        if (!fineLocationGranted && !coarseLocationGranted) {
          throw new Error('Location permission denied');
        }

        const backgroundGranted =
          granted[PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION] ===
          PermissionsAndroid.RESULTS.GRANTED;
        if (!backgroundGranted) {
          console.warn(
            'Background location permission denied. Background tracking will be limited.',
          );
        }
      }

      await AsyncStorage.setItem(LOCATION_PERMISSION_KEY, 'true');
      return true;
    } catch (error) {
      console.error('Error requesting permissions:', error);
      return false;
    }
  }

  // Check if permissions are granted
  async hasPermissions() {
    try {
      const stored = await AsyncStorage.getItem(LOCATION_PERMISSION_KEY);
      if (stored !== 'true') {
        return false;
      }

      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        );
        return granted;
      }

      return true; // iOS permissions are handled differently
    } catch (error) {
      console.error('Error checking permissions:', error);
      return false;
    }
  }

  // Get current location
  async getCurrentLocation() {
    try {
      const hasPermission = await this.hasPermissions();
      if (!hasPermission) {
        const granted = await this.requestPermissions();
        if (!granted) {
          throw new Error('Location permission not granted');
        }
      }

      let lastError;
      let position;

      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          position = await this.getCurrentPositionOnce({
            enableHighAccuracy: attempt === 0,
            timeout: 12000,
            maximumAge: 60000,
          });
          break;
        } catch (e) {
          lastError = e;
          if (!this.isTransientProviderError(e) || attempt === 2) {
            break;
          }
          await this.sleep(600 * (attempt + 1));
        }
      }

      if (!position?.coords?.latitude || !position?.coords?.longitude) {
        const stored = await this.getLastKnownLocation();
        if (stored?.latitude && stored?.longitude) {
          return { ...stored, isStale: true };
        }
        throw lastError || new Error('Failed to get current location');
      }

      const location = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        timestamp: Date.now(),
        accuracy: position.coords.accuracy,
      };

      this.currentLocation = location;
      await AsyncStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(location));
      return location;
    } catch (error) {
      console.error('Error getting current location:', error);
      throw error;
    }
  }

  // Start location tracking
  async startTracking(onLocationUpdate, onGeofenceChange) {
    try {
      const hasPermission = await this.hasPermissions();
      if (!hasPermission) {
        const granted = await this.requestPermissions();
        if (!granted) {
          throw new Error(
            'Location permissions required for attendance tracking',
          );
        }
      }

      this.onLocationUpdate = onLocationUpdate;
      this.onGeofenceChange = onGeofenceChange;

      // Start watching location changes
      this.watchId = Geolocation.watchPosition(
        position => {
          this.handleLocationUpdate(position);
        },
        error => {
          console.error('Location tracking error:', error);
        },
        {
          enableHighAccuracy: true,
          timeout: 30000,
          maximumAge: 10000,
          distanceFilter: 10, // Update when moved 10 meters
        },
      );

      this.isTracking = true;
      console.log('Location tracking started');
      return true;
    } catch (error) {
      console.error('Error starting location tracking:', error);
      throw error;
    }
  }

  // Stop location tracking
  async stopTracking() {
    if (this.watchId !== null) {
      Geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.isTracking = false;
    this.onLocationUpdate = null;
    this.onGeofenceChange = null;
    console.log('Location tracking stopped');
  }

  // Handle location updates
  async handleLocationUpdate(position) {
    const newLocation = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      timestamp: Date.now(),
      accuracy: position.coords.accuracy,
    };

    this.currentLocation = newLocation;
    await AsyncStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(newLocation));

    // Check geofence
    const geofenceResult = this.checkGeofence(
      newLocation.latitude,
      newLocation.longitude,
    );
    const newStatus = geofenceResult.isInside ? 'inside' : 'outside';

    // Notify about location update
    if (this.onLocationUpdate) {
      this.onLocationUpdate(newLocation, geofenceResult);
    }

    // Check for geofence status change
    if (newStatus !== this.geofenceStatus) {
      const previousStatus = this.geofenceStatus;
      this.geofenceStatus = newStatus;

      await AsyncStorage.setItem(GEOFENCE_STATUS_KEY, newStatus);

      // Send notification about geofence change
      if (newStatus === 'inside' && previousStatus === 'outside') {
        this.sendNotification(
          'Entered Office Area',
          `You've entered ${geofenceResult.office.name}. Attendance will be tracked automatically.`,
        );
      } else if (newStatus === 'outside' && previousStatus === 'inside') {
        this.sendNotification(
          'Left Office Area',
          "You've left the office area. Don't forget to check out if needed.",
        );
      }

      // Notify about geofence change
      if (this.onGeofenceChange) {
        this.onGeofenceChange(newStatus, geofenceResult.office, previousStatus);
      }
    }
  }

  // Send local notification
  sendNotification(title, message) {
    PushNotification.localNotification({
      title: title,
      message: message,
      playSound: true,
      soundName: 'default',
    });
  }

  // Get last known location
  async getLastKnownLocation() {
    try {
      const stored = await AsyncStorage.getItem(LAST_LOCATION_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch (error) {
      console.error('Error getting last known location:', error);
      return null;
    }
  }

  // Get current geofence status
  async getGeofenceStatus() {
    try {
      const stored = await AsyncStorage.getItem(GEOFENCE_STATUS_KEY);
      return stored || 'unknown';
    } catch (error) {
      console.error('Error getting geofence status:', error);
      return 'unknown';
    }
  }

  // Get office locations
  getOfficeLocations() {
    return OFFICE_LOCATIONS;
  }

  // Find nearest office
  findNearestOffice(latitude, longitude) {
    let nearestOffice = null;
    let minDistance = Infinity;

    for (const office of OFFICE_LOCATIONS) {
      const distance = this.calculateDistance(
        latitude,
        longitude,
        office.latitude,
        office.longitude,
      );

      if (distance < minDistance) {
        minDistance = distance;
        nearestOffice = { ...office, distance };
      }
    }

    return nearestOffice;
  }

  // Get suggested locations for manual check-in
  async getSuggestedLocations() {
    try {
      const currentLocation = await this.getCurrentLocation();
      const nearestOffice = this.findNearestOffice(
        currentLocation.latitude,
        currentLocation.longitude,
      );

      const suggestions = [
        {
          id: 'current_location',
          name: 'Current Location',
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          distance: 0,
          type: 'current',
        },
      ];

      if (nearestOffice && nearestOffice.distance <= 1000) {
        // Within 1km
        suggestions.push({
          ...nearestOffice,
          type: 'office',
        });
      }

      return suggestions;
    } catch (error) {
      console.error('Error getting suggested locations:', error);
      return [];
    }
  }
}

export default new LocationService();
