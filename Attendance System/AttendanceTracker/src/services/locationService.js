import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Office locations with default geofence radius (200 meters)
const OFFICE_LOCATIONS = [
  {
    id: 'main_office',
    name: 'Main Office',
    latitude: 40.7128, // Will be updated to user's current location
    longitude: -74.0060, // Will be updated to user's current location
    radius: 200, // meters
    address: 'Current Location' // Will be updated dynamically
  },
  {
    id: 'branch_office',
    name: 'Branch Office',
    latitude: 40.7128, // Will be updated to user's current location
    longitude: -74.0060, // Will be updated to user's current location
    radius: 200,  
    address: 'Current Location' // Will be updated dynamically
  }
];

// Storage keys
const LOCATION_PERMISSION_KEY = 'location_permission_granted';
const LAST_LOCATION_KEY = 'last_known_location';
const GEOFENCE_STATUS_KEY = 'geofence_status';
const OFFICE_SETTINGS_KEY = 'office_settings'; // per-office radius overrides
const USER_LOCATION_KEY = 'user_current_location'; // Store user's actual location

class LocationService {
  constructor() {
    this.watchId = null;
    this.isTracking = false;
    this.currentLocation = null;
    this.geofenceStatus = 'outside'; // 'inside', 'outside', 'unknown'
    this.lastGeofenceCheck = null;
    this.onLocationUpdate = null;
    this.onGeofenceChange = null;
    this.officeSettingsLoaded = false;
    this.userLocationUpdated = false;
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  isTransientProviderError(error) {
    const msg = (error?.message || '').toString().toLowerCase();
    return msg.includes('google play') || msg.includes('service disconnection') || msg.includes('timing out');
  }

  // Initialize location service
  async initialize() {
    try {
      // No-op for now. Location will be loaded when needed.
      console.log('Location service initialized successfully');
    } catch (error) {
      console.error('Error initializing location service:', error);
      // Don't throw - let app continue with default locations
    }
  }

  // Safe method to update location when user interacts with app
  async updateUserLocationWhenReady() {
    try {
      // Only update if we haven't already and if user is likely to grant permissions
      if (!this.userLocationUpdated) {
        await this.loadOfficeSettings(); // Load settings here, when location is actually needed
        await this.updateOfficeLocationsToCurrentLocation();
      }
    } catch (error) {
      console.warn('Location update failed:', error.message);
      // Don't crash - continue with default locations
    }
  }

  // Update office locations to user's current location
  async updateOfficeLocationsToCurrentLocation() {
    try {
      // Check if we already have the user's location stored
      const storedLocation = await AsyncStorage.getItem(USER_LOCATION_KEY);
      if (storedLocation && !this.userLocationUpdated) {
        const location = JSON.parse(storedLocation);
        await this.applyUserLocationToOffices(location);
        this.userLocationUpdated = true;
        return;
      }

      // Check if we have location permissions first
      const hasPermission = await this.hasPermissions();
      if (!hasPermission) {
        console.log('Location permissions not granted, skipping location update');
        return;
      }

      // Get current location with timeout
      const currentLocation = await this.getCurrentLocation();
      if (currentLocation && currentLocation.latitude && currentLocation.longitude) {
        // Store the user's location
        await AsyncStorage.setItem(USER_LOCATION_KEY, JSON.stringify(currentLocation));
        
        // Update office locations
        await this.applyUserLocationToOffices(currentLocation);
        this.userLocationUpdated = true;

        console.log('Office locations updated to user\'s current location:', currentLocation);
      } else {
        console.log('Could not get valid location, using default office locations');
      }
    } catch (error) {
      console.warn('Error updating office locations to current location:', error.message);
      // Don't throw - let app continue with default locations
    }
  }

  // Apply user's location to office locations
  async applyUserLocationToOffices(location) {
    try {
      // Get formatted address for the location
      const address = await this.getFormattedAddress(location.latitude, location.longitude) || 'Current Location';

      // Update main office
      const mainOffice = OFFICE_LOCATIONS.find(o => o.id === 'main_office');
      if (mainOffice) {
        mainOffice.latitude = location.latitude;
        mainOffice.longitude = location.longitude;
        mainOffice.address = address;
      }

      // Update branch office (slightly offset for demonstration)
      const branchOffice = OFFICE_LOCATIONS.find(o => o.id === 'branch_office');
      if (branchOffice) {
        // Add small offset to branch office (about 100 meters away)
        branchOffice.latitude = location.latitude + 0.001;
        branchOffice.longitude = location.longitude + 0.001;
        branchOffice.address = address + ' (Branch)';
      }
    } catch (error) {
      console.error('Error applying user location to offices:', error);
    }
  }

  // Load office radius overrides from storage and apply to in-memory offices
  async loadOfficeSettings() {
    try {
      const stored = await AsyncStorage.getItem(OFFICE_SETTINGS_KEY);
      const settings = stored ? JSON.parse(stored) : {};

      OFFICE_LOCATIONS.forEach(office => {
        const override = settings[office.id];
        if (override && typeof override.radius === 'number') {
          office.radius = override.radius;
        }
      });

      this.officeSettingsLoaded = true;
    } catch (error) {
      console.error('Error loading office settings:', error);
    }
  }

  // Update radius for a specific office and persist the change
  async setOfficeRadius(officeId, radius) {
    try {
      const stored = await AsyncStorage.getItem(OFFICE_SETTINGS_KEY);
      const settings = stored ? JSON.parse(stored) : {};

      settings[officeId] = {
        ...(settings[officeId] || {}),
        radius,
      };

      await AsyncStorage.setItem(OFFICE_SETTINGS_KEY, JSON.stringify(settings));

      const office = OFFICE_LOCATIONS.find(o => o.id === officeId);
      if (office) {
        office.radius = radius;
      }

      return office;
    } catch (error) {
      console.error('Error setting office radius:', error);
      throw error;
    }
  }

  // Calculate distance between two coordinates using Haversine formula
  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c; // Distance in meters
  }

  // Check if current location is within any office geofence
  checkGeofence(latitude, longitude) {
    for (const office of OFFICE_LOCATIONS) {
      const distance = this.calculateDistance(
        latitude, longitude,
        office.latitude, office.longitude
      );
      
      if (distance <= office.radius) {
        return {
          isInside: true,
          office: office,
          distance: distance
        };
      }
    }
    
    return {
      isInside: false,
      office: null,
      distance: null
    };
  }

  // Request location permissions
  async requestPermissions() {
    try {
      // Request foreground location permission
      const { status: foregroundStatus } = await Location.requestForegroundPermissionsAsync();
      
      if (foregroundStatus !== 'granted') {
        throw new Error('Foreground location permission denied');
      }

      // Request background location permission
      const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
      
      if (backgroundStatus !== 'granted') {
        console.warn('Background location permission denied. Background tracking will be limited.');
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
      if (stored !== 'true') return false;

      const { status: foregroundStatus } = await Location.getForegroundPermissionsAsync();
      return foregroundStatus === 'granted';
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
        throw new Error('Location permission not granted');
      }

      try {
        const lastKnown = await Location.getLastKnownPositionAsync({
          maxAge: 2 * 60 * 1000,
          requiredAccuracy: 200,
        });
        if (lastKnown?.coords?.latitude && lastKnown?.coords?.longitude) {
          const fastLocation = {
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
            timestamp: Date.now(),
            accuracy: lastKnown.coords.accuracy,
          };
          this.currentLocation = fastLocation;
          await AsyncStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(fastLocation));
          return fastLocation;
        }
      } catch (e) {
        // ignore and continue to live location
      }

      let lastError;
      let location;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          location = await Location.getCurrentPositionAsync({
            accuracy: attempt === 0 ? Location.Accuracy.High : Location.Accuracy.Balanced,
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

      if (!location) {
        const stored = await this.getLastKnownLocation();
        if (stored?.latitude && stored?.longitude) {
          return { ...stored, isStale: true };
        }
        throw lastError || new Error('Failed to get current location');
      }

      this.currentLocation = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        timestamp: Date.now(),
        accuracy: location.coords.accuracy
      };

      await AsyncStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(this.currentLocation));
      return this.currentLocation;
    } catch (error) {
      console.error('Error getting current location:', error);
      throw error;
    }
  }

  // Start location tracking
  async startTracking(onLocationUpdate, onGeofenceChange) {
    try {
      if (!this.officeSettingsLoaded) {
        await this.loadOfficeSettings();
      }
      const hasPermission = await this.hasPermissions();
      if (!hasPermission) {
        const granted = await this.requestPermissions();
        if (!granted) {
          throw new Error('Location permissions required for attendance tracking');
        }
      }

      this.onLocationUpdate = onLocationUpdate;
      this.onGeofenceChange = onGeofenceChange;

      // Start watching location changes
      this.watchId = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 30000, // Update every 30 seconds
          distanceInterval: 10, // Update when moved 10 meters
        },
        (location) => {
          this.handleLocationUpdate(location);
        }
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
    if (this.watchId) {
      this.watchId.remove();
      this.watchId = null;
    }
    this.isTracking = false;
    this.onLocationUpdate = null;
    this.onGeofenceChange = null;
    console.log('Location tracking stopped');
  }

  // Handle location updates
  async handleLocationUpdate(location) {
    const newLocation = {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      timestamp: Date.now(),
      accuracy: location.coords.accuracy
    };

    this.currentLocation = newLocation;
    await AsyncStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(newLocation));

    // Check geofence
    const geofenceResult = this.checkGeofence(newLocation.latitude, newLocation.longitude);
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
        await this.sendNotification(
          'Entered Office Area',
          `You've entered ${geofenceResult.office.name}. Attendance will be tracked automatically.`
        );
      } else if (newStatus === 'outside' && previousStatus === 'inside') {
        await this.sendNotification(
          'Left Office Area',
          'You\'ve left the office area. Don\'t forget to check out if needed.'
        );
      }

      // Notify about geofence change
      if (this.onGeofenceChange) {
        this.onGeofenceChange(newStatus, geofenceResult.office, previousStatus);
      }
    }
  }

  // Send local notification (simplified for Expo Go compatibility)
  async sendNotification(title, body) {
    try {
      // For Expo Go compatibility, we'll just log the notification
      // In a production app, you would use expo-notifications or react-native push notifications
      console.log(`📱 Notification: ${title} - ${body}`);

      // You could also show an alert instead
      // Alert.alert(title, body);
    } catch (error) {
      console.error('Error sending notification:', error);
    }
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
    // Return default locations without loading settings to prevent startup issues
    return OFFICE_LOCATIONS;
  }

  // Find nearest office
  findNearestOffice(latitude, longitude) {
    let nearestOffice = null;
    let minDistance = Infinity;

    for (const office of OFFICE_LOCATIONS) {
      const distance = this.calculateDistance(
        latitude, longitude,
        office.latitude, office.longitude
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

      const suggestions = [
        {
          id: 'current_location',
          name: 'Current Location',
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          distance: 0,
          type: 'current'
        }
      ];

      // Include all offices within 1km so user can choose when near multiple sites
      OFFICE_LOCATIONS.forEach(office => {
        const distance = this.calculateDistance(
          currentLocation.latitude,
          currentLocation.longitude,
          office.latitude,
          office.longitude
        );

        if (distance <= 1000) {
          suggestions.push({
            ...office,
            distance,
            type: 'office'
          });
        }
      });

      return suggestions;
    } catch (error) {
      console.error('Error getting suggested locations:', error);
      return [];
    }
  }

  // Reverse-geocode coordinates into a human-readable address
  async getFormattedAddress(latitude, longitude) {
    try {
      const results = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (!results || !results.length) {
        return null;
      }

      const place = results[0];

      const village = place.name || place.street || place.city || place.subregion || '';
      const district = place.subregion || place.city || '';
      const state = place.region || '';
      const country = place.country || '';

      const parts = [village, district, state, country]
        .map(part => (part || '').toString().trim())
        .filter(Boolean);

      if (!parts.length) {
        return null;
      }

      return parts.join(', ');
    } catch (error) {
      console.error('Error reverse geocoding location:', error);
      return null;
    }
  }
}

export default new LocationService();
