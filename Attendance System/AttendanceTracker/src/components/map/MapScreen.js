import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Modal,
  ScrollView,
  Animated,
  Dimensions,
  Platform
} from 'react-native';
import { MapView, Marker, Circle, Polyline, PROVIDER_GOOGLE } from './MapViewWrapper';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import locationService from '../../services/locationService';
import attendanceService from '../../services/attendanceService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const MapScreen = ({ navigation }) => {
  // Core state
  const [currentLocation, setCurrentLocation] = useState(null);
  const [officeLocations, setOfficeLocations] = useState([]);
  const [geofenceStatus, setGeofenceStatus] = useState('unknown');
  const [loading, setLoading] = useState(true);
  const [mapRegion, setMapRegion] = useState({
    latitude: 12.970500,
    longitude: 80.042806,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  });

  // New enhanced features state
  const [mapType, setMapType] = useState('standard');
  const [showAttendanceHistory, setShowAttendanceHistory] = useState(false);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [trackingEnabled, setTrackingEnabled] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [locationPath, setLocationPath] = useState([]);
  const [showDistanceInfo, setShowDistanceInfo] = useState(false);
  const [selectedOffice, setSelectedOffice] = useState(null);
  const [showStreetView, setShowStreetView] = useState(false);
  const [streetViewLocation, setStreetViewLocation] = useState(null);
  const [nearestOffice, setNearestOffice] = useState(null);
  const [currentAddress, setCurrentAddress] = useState(null);
  
  // Refs and animations
  const mapRef = useRef(null);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const locationIntervalRef = useRef(null);

  useEffect(() => {
    initializeMap();
    // Location tracking will be started manually when needed
    loadAttendanceHistory();

    // Cleanup function
    return () => {
      if (locationIntervalRef.current) {
        clearInterval(locationIntervalRef.current);
      }
      stopLocationTracking();
    };
  }, []);

  useEffect(() => {
    if (trackingEnabled) {
      setupLocationTracking();
      startRealTimeLocationUpdates();
    } else {
      stopLocationTracking();
      if (locationIntervalRef.current) {
        clearInterval(locationIntervalRef.current);
        locationIntervalRef.current = null;
      }
    }
  }, [trackingEnabled]);

  const initializeMap = async () => {
    try {
      setLoading(true);
      
      // Get office locations
      const offices = locationService.getOfficeLocations();
      setOfficeLocations(offices);
      
      // Get current location with higher accuracy
      await updateCurrentLocation();
      
      // Get geofence status
      const status = await locationService.getGeofenceStatus();
      setGeofenceStatus(status);
      
      // Start real-time location updates if tracking enabled
      if (trackingEnabled) {
        startRealTimeLocationUpdates();
      }
      
    } catch (error) {
      console.error('Error initializing map:', error);
      Alert.alert('Error', 'Failed to load map data. Please check your location permissions.');
    } finally {
      setLoading(false);
    }
  };

  // Start real-time location updates
  const startRealTimeLocationUpdates = () => {
    // Clear any existing interval
    if (locationIntervalRef.current) {
      clearInterval(locationIntervalRef.current);
    }

    locationIntervalRef.current = setInterval(async () => {
      if (trackingEnabled) {
        try {
          await updateCurrentLocation(false); // Don't center map on periodic updates
        } catch (error) {
          console.error('Error updating location:', error);
        }
      } else {
        clearInterval(locationIntervalRef.current);
        locationIntervalRef.current = null;
      }
    }, 5000); // Update every 5 seconds
  };

  const updateCurrentLocation = async (centerMap = true) => {
    try {
      const hasPermission = await locationService.hasPermissions();
      if (!hasPermission) {
        const granted = await locationService.requestPermissions();
        if (!granted) {
          Alert.alert(
            'Location Permission Required',
            'Please enable location permissions to view your position on the map.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => {
                // In a real app, you would open device settings
                Alert.alert('Please go to Settings > Privacy > Location Services to enable location access.');
              }}
            ]
          );
          return;
        }
      }

      const location = await locationService.getCurrentLocation();
      setCurrentLocation(location);
      const nearest = locationService.findNearestOffice(location.latitude, location.longitude);
      setNearestOffice(nearest);

      const address = await locationService.getFormattedAddress(location.latitude, location.longitude);
      if (address) {
        setCurrentAddress(address);
      }
      
      // Update map region to center on current location only if requested
      if (centerMap) {
        setMapRegion({
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.008, // Slightly more zoomed in
          longitudeDelta: 0.008,
        });
      }

      // Check geofence status with new location
      const geofenceResult = locationService.checkGeofence(location.latitude, location.longitude);
      const newStatus = geofenceResult.isInside ? 'inside' : 'outside';
      if (newStatus !== geofenceStatus) {
        setGeofenceStatus(newStatus);
      }
      
    } catch (error) {
      console.error('Error getting current location:', error);
      // Try to get last known location
      try {
        const lastLocation = await locationService.getLastKnownLocation();
        if (lastLocation) {
          setCurrentLocation(lastLocation);
          const nearest = locationService.findNearestOffice(lastLocation.latitude, lastLocation.longitude);
          setNearestOffice(nearest);

          const address = await locationService.getFormattedAddress(lastLocation.latitude, lastLocation.longitude);
          if (address) {
            setCurrentAddress(address);
          }
          if (centerMap) {
            setMapRegion({
              latitude: lastLocation.latitude,
              longitude: lastLocation.longitude,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            });
          }
        } else {
          Alert.alert(
            'Location Unavailable',
            'Unable to get your current location. Please check your GPS settings and try again.'
          );
        }
      } catch (fallbackError) {
        console.error('Error getting last known location:', fallbackError);
      }
    }
  };

  const setupLocationTracking = async () => {
    try {
      await locationService.startTracking(
        enhancedHandleLocationUpdate,
        handleGeofenceChange
      );
    } catch (error) {
      console.error('Error setting up location tracking:', error);
    }
  };

  const handleLocationUpdate = (location, geofenceResult) => {
    setCurrentLocation(location);
    setGeofenceStatus(geofenceResult.isInside ? 'inside' : 'outside');
  };

  const handleGeofenceChange = (newStatus, office, previousStatus) => {
    setGeofenceStatus(newStatus);
  };

  // Load attendance history for map markers
  const loadAttendanceHistory = async () => {
    try {
      const history = await attendanceService.getAttendanceHistory();
      const recentHistory = history.slice(-20); // Show last 20 records
      setAttendanceHistory(recentHistory);
    } catch (error) {
      console.error('Error loading attendance history:', error);
    }
  };

  // Stop location tracking
  const stopLocationTracking = async () => {
    try {
      await locationService.stopTracking();
    } catch (error) {
      console.error('Error stopping location tracking:', error);
    }
  };

  // Toggle map type
  const toggleMapType = () => {
    const types = ['standard', 'satellite', 'hybrid'];
    const currentIndex = types.indexOf(mapType);
    const nextIndex = (currentIndex + 1) % types.length;
    setMapType(types[nextIndex]);
  };

  // Search for locations
  const searchLocations = async (query) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    try {
      // Search in office locations
      const officeResults = officeLocations.filter(office => 
        office.name.toLowerCase().includes(query.toLowerCase()) ||
        office.address.toLowerCase().includes(query.toLowerCase())
      );

      // Add attendance history locations
      const historyResults = attendanceHistory
        .filter(record => 
          record.location && (
            record.location.address?.toLowerCase().includes(query.toLowerCase()) ||
            record.type.toLowerCase().includes(query.toLowerCase())
          )
        )
        .map(record => ({
          ...record.location,
          id: `history_${record.id}`,
          name: `${record.type} Location`,
          type: 'history'
        }));

      setSearchResults([...officeResults, ...historyResults]);
    } catch (error) {
      console.error('Error searching locations:', error);
    }
  };

  // Navigate to selected location
  const navigateToLocation = (location) => {
    const region = {
      latitude: location.latitude,
      longitude: location.longitude,
      latitudeDelta: 0.005,
      longitudeDelta: 0.005,
    };
    
    setMapRegion(region);
    if (mapRef.current) {
      mapRef.current.animateToRegion(region, 1000);
    }
    
    setSelectedOffice(location);
    setShowSearchModal(false);
    setSearchQuery('');
  };

  // Calculate distance to selected office
  const calculateDistanceToOffice = (office) => {
    if (!currentLocation || !office) return null;
    
    return locationService.calculateDistance(
      currentLocation.latitude,
      currentLocation.longitude,
      office.latitude,
      office.longitude
    );
  };

  // Toggle attendance history markers
  const toggleAttendanceHistory = () => {
    setShowAttendanceHistory(!showAttendanceHistory);
    if (!showAttendanceHistory) {
      loadAttendanceHistory();
    }
  };

  // Get attendance marker color based on type
  const getAttendanceMarkerColor = (type) => {
    switch (type.toLowerCase()) {
      case 'check-in': return '#4CAF50';
      case 'check-out': return '#FF9800';
      case 'break-start': return '#2196F3';
      case 'break-end': return '#9C27B0';
      default: return '#757575';
    }
  };

  // Update location path for tracking
  const updateLocationPath = (newLocation) => {
    setLocationPath(prevPath => {
      const newPath = [...prevPath, {
        latitude: newLocation.latitude,
        longitude: newLocation.longitude
      }];
      // Keep only last 50 points to avoid performance issues
      return newPath.slice(-50);
    });
  };

  // Enhanced location update handler
  const enhancedHandleLocationUpdate = (location, geofenceResult) => {
    handleLocationUpdate(location, geofenceResult);
    if (trackingEnabled) {
      updateLocationPath(location);
    }
  };

  // Street View functions
  const openStreetView = (location) => {
    if (!location) {
      Alert.alert('Error', 'Location not available for Street View');
      return;
    }
    
    setStreetViewLocation(location);
    setShowStreetView(true);
  };

  const openCurrentLocationStreetView = () => {
    if (!currentLocation) {
      Alert.alert('Error', 'Current location not available');
      return;
    }
    
    openStreetView({
      latitude: currentLocation.latitude,
      longitude: currentLocation.longitude,
      name: 'Current Location'
    });
  };

  const openOfficeStreetView = (office) => {
    openStreetView({
      latitude: office.latitude,
      longitude: office.longitude,
      name: office.name
    });
  };

  const centerOnCurrentLocation = async () => {
    try {
      setLoading(true);
      await updateCurrentLocation(true); // Force center on location
      
      // Animate to user location if map ref is available
      if (mapRef.current && currentLocation) {
        mapRef.current.animateToRegion({
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          latitudeDelta: 0.008,
          longitudeDelta: 0.008,
        }, 1000);
      }
      
    } catch (error) {
      console.error('Error centering on location:', error);
      Alert.alert(
        'Location Error', 
        'Failed to get your current location. Please ensure GPS is enabled and location permissions are granted.'
      );
    } finally {
      setLoading(false);
    }
  };

  const centerOnOffice = (office) => {
    setMapRegion({
      latitude: office.latitude,
      longitude: office.longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    });
  };

  const getStatusColor = () => {
    switch (geofenceStatus) {
      case 'inside': return '#4CAF50';
      case 'outside': return '#FF9800';
      default: return '#9E9E9E';
    }
  };

  const getStatusText = () => {
    switch (geofenceStatus) {
      case 'inside': return 'Inside Office Area';
      case 'outside': return 'Outside Office Area';
      default: return 'Location Unknown';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Loading map...</Text>
      </View>
    );
  }

  // Show error state if map fails to load
  const renderMapError = () => (
    <View style={styles.errorContainer}>
      <Ionicons name="map" size={64} color="#ccc" />
      <Text style={styles.errorTitle}>Map Unavailable</Text>
      <Text style={styles.errorText}>
        Unable to load the map. Please check your internet connection and try again.
      </Text>
      <TouchableOpacity
        style={styles.retryButton}
        onPress={() => {
          setLoading(true);
          initializeMap();
        }}
      >
        <Text style={styles.retryButtonText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Enhanced Header */}
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.enhancedHeader}
        start={{x: 0, y: 0}}
        end={{x: 1, y: 0}}
      >
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Office Map</Text>
          <Text style={styles.headerSubtitle}>
            {trackingEnabled ? 'Live Tracking' : 'Tracking Paused'}
          </Text>
        </View>
        
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => setShowSearchModal(true)}
          >
            <Ionicons name="search" size={20} color="#fff" />
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => setShowSettings(true)}
          >
            <Ionicons name="settings" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Enhanced Status Bar */}
      <View style={styles.enhancedStatusBar}>
        <View style={styles.statusRow}>
          <View style={styles.statusIndicator}>
            <View style={[styles.statusDot, { backgroundColor: getStatusColor() }]} />
            <Text style={[styles.statusText, { color: getStatusColor() }]}>
              {getStatusText()}
            </Text>
          </View>
          
          {selectedOffice && currentLocation && (
            <View style={styles.distanceInfo}>
              <Ionicons name="location" size={16} color="#666" />
              <Text style={styles.distanceText}>
                {(() => {
                  const meters = calculateDistanceToOffice(selectedOffice) || 0;
                  const km = meters / 1000;
                  return `${km.toFixed(2)} km away`;
                })()}
              </Text>
            </View>
          )}
        </View>

        {/* Current Location Name / Nearest Office */}
        {(nearestOffice || currentLocation) && (
          <View style={styles.locationNameRow}>
            <Ionicons name="business" size={16} color="#666" />
            <Text style={styles.locationNameText}>
              {nearestOffice ? nearestOffice.name : 'Current Location'}
            </Text>
          </View>
        )}

        {currentAddress && (
          <View style={styles.locationNameRow}>
            <Ionicons name="location-outline" size={16} color="#666" />
            <Text style={styles.locationNameText}>{currentAddress}</Text>
          </View>
        )}
        
        {/* Location Accuracy Indicator */}
        {currentLocation && (
          <View style={styles.accuracyRow}>
            <View style={styles.accuracyIndicator}>
              <Ionicons name="locate" size={14} color="#666" />
              <Text style={styles.accuracyText}>
                GPS Accuracy: ±{Math.round(currentLocation.accuracy || 0)}m
              </Text>
              <View style={[
                styles.accuracyBadge,
                { 
                  backgroundColor: 
                    currentLocation.accuracy <= 10 ? '#4CAF50' : 
                    currentLocation.accuracy <= 50 ? '#FF9800' : '#FF5722'
                }
              ]}>
                <Text style={styles.accuracyBadgeText}>
                  {currentLocation.accuracy <= 10 ? 'HIGH' : 
                   currentLocation.accuracy <= 50 ? 'MEDIUM' : 'LOW'}
                </Text>
              </View>
            </View>
            
            <Text style={styles.lastUpdateText}>
              Last updated: {new Date().toLocaleTimeString()}
            </Text>
          </View>
        )}
      </View>

      {/* Floating Action Buttons */}
      <View style={styles.floatingActions}>
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: trackingEnabled ? '#FF5722' : '#4CAF50' }]}
          onPress={() => setTrackingEnabled(!trackingEnabled)}
        >
          <Ionicons 
            name={trackingEnabled ? "pause" : "play"} 
            size={20} 
            color="#fff" 
          />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.fab}
          onPress={centerOnCurrentLocation}
        >
          <Ionicons name="locate" size={20} color="#fff" />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.fab}
          onPress={toggleMapType}
        >
          <Ionicons name="layers" size={20} color="#fff" />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: showAttendanceHistory ? '#FF9800' : '#667eea' }]}
          onPress={toggleAttendanceHistory}
        >
          <Ionicons name="time" size={20} color="#fff" />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: '#E91E63' }]}
          onPress={openCurrentLocationStreetView}
        >
          <Ionicons name="camera" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Enhanced Map */}
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={styles.map}
        region={mapRegion}
        onRegionChangeComplete={setMapRegion}
        mapType={mapType}
        showsUserLocation={true}
        showsMyLocationButton={false}
        showsCompass={true}
        showsScale={true}
        showsTraffic={true}
        showsBuildings={true}
        showsIndoors={true}
        showsPointsOfInterest={true}
        pitchEnabled={true}
        rotateEnabled={true}
        zoomEnabled={true}
        scrollEnabled={true}
        followsUserLocation={trackingEnabled}
        userLocationAnnotationTitle="Your Location"
        userLocationCalloutEnabled={true}
        loadingEnabled={true}
        loadingIndicatorColor="#667eea"
        loadingBackgroundColor="#f8f9fa"
      >
        {/* Location Path Polyline */}
        {locationPath.length > 1 && trackingEnabled && (
          <Polyline
            coordinates={locationPath}
            strokeColor="#667eea"
            strokeWidth={3}
            strokePattern={[10, 5]}
          />
        )}

        {/* Current Location Marker */}
        {currentLocation && (
          <Marker
            coordinate={{
              latitude: currentLocation.latitude,
              longitude: currentLocation.longitude,
            }}
            title="Your Location"
            description={`Accuracy: ${Math.round(currentLocation.accuracy || 0)}m`}
            anchor={{x: 0.5, y: 0.5}}
          >
            <View style={styles.currentLocationMarker}>
              <View style={styles.currentLocationDot} />
              <View style={styles.currentLocationPulse} />
            </View>
          </Marker>
        )}

        {/* Office Locations and Geofences */}
        {officeLocations.map((office) => (
          <React.Fragment key={office.id}>
            {/* Office Marker */}
            <Marker
              coordinate={{
                latitude: office.latitude,
                longitude: office.longitude,
              }}
              title={office.name}
              description={`${office.address} - Tap for options`}
              onPress={() => {
                setSelectedOffice(office);
                navigateToLocation(office);
                
                // Show options for the office
                Alert.alert(
                  office.name,
                  'Choose an action:',
                  [
                    {
                      text: 'Navigate Here',
                      onPress: () => navigateToLocation(office)
                    },
                    {
                      text: 'Street View',
                      onPress: () => openOfficeStreetView(office)
                    },
                    {
                      text: 'Cancel',
                      style: 'cancel'
                    }
                  ]
                );
              }}
            >
              <View style={[
                styles.officeMarker,
                selectedOffice?.id === office.id && styles.selectedOfficeMarker
              ]}>
                <Ionicons name="business" size={24} color="#fff" />
              </View>
            </Marker>

            {/* Geofence Circle */}
            <Circle
              center={{
                latitude: office.latitude,
                longitude: office.longitude,
              }}
              radius={office.radius}
              strokeColor={selectedOffice?.id === office.id ? "rgba(255, 152, 0, 0.8)" : "rgba(102, 126, 234, 0.5)"}
              fillColor={selectedOffice?.id === office.id ? "rgba(255, 152, 0, 0.2)" : "rgba(102, 126, 234, 0.1)"}
              strokeWidth={selectedOffice?.id === office.id ? 3 : 2}
            />
          </React.Fragment>
        ))}

        {/* Attendance History Markers */}
        {showAttendanceHistory && attendanceHistory.map((record, index) => {
          if (!record.location || !record.location.latitude) return null;
          
          return (
            <Marker
              key={`attendance_${record.id}_${index}`}
              coordinate={{
                latitude: record.location.latitude,
                longitude: record.location.longitude,
              }}
              title={`${record.type} - ${new Date(record.timestamp).toLocaleTimeString()}`}
              description={`${new Date(record.timestamp).toLocaleDateString()}`}
            >
              <View style={[
                styles.attendanceMarker,
                { backgroundColor: getAttendanceMarkerColor(record.type) }
              ]}>
                <Text style={styles.attendanceMarkerText}>
                  {record.type.charAt(0).toUpperCase()}
                </Text>
              </View>
            </Marker>
          );
        })}
      </MapView>

      {/* Search Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={showSearchModal}
        onRequestClose={() => setShowSearchModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.searchModal}>
            <View style={styles.searchHeader}>
              <Text style={styles.searchTitle}>Search Locations</Text>
              <TouchableOpacity onPress={() => setShowSearchModal(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.searchInputContainer}>
              <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search offices, locations..."
                value={searchQuery}
                onChangeText={(text) => {
                  setSearchQuery(text);
                  searchLocations(text);
                }}
                autoFocus
              />
            </View>
            
            <ScrollView style={styles.searchResults}>
              {searchResults.map((result, index) => (
                <TouchableOpacity
                  key={`${result.id}_${index}`}
                  style={styles.searchResultItem}
                  onPress={() => navigateToLocation(result)}
                >
                  <View style={styles.searchResultIcon}>
                    <Ionicons 
                      name={result.type === 'history' ? "time" : "business"} 
                      size={20} 
                      color="#667eea" 
                    />
                  </View>
                  <View style={styles.searchResultContent}>
                    <Text style={styles.searchResultName}>{result.name}</Text>
                    <Text style={styles.searchResultAddress}>{result.address}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Settings Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={showSettings}
        onRequestClose={() => setShowSettings(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.settingsModal}>
            <View style={styles.settingsHeader}>
              <Text style={styles.settingsTitle}>Map Settings</Text>
              <TouchableOpacity onPress={() => setShowSettings(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.settingsContent}>
              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <Text style={styles.settingLabel}>Live Tracking</Text>
                  <Text style={styles.settingDescription}>Track your location in real-time</Text>
                </View>
                <TouchableOpacity
                  style={[styles.toggle, trackingEnabled && styles.toggleActive]}
                  onPress={() => setTrackingEnabled(!trackingEnabled)}
                >
                  <View style={[styles.toggleButton, trackingEnabled && styles.toggleButtonActive]} />
                </TouchableOpacity>
              </View>
              
              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <Text style={styles.settingLabel}>Attendance History</Text>
                  <Text style={styles.settingDescription}>Show attendance markers on map</Text>
                </View>
                <TouchableOpacity
                  style={[styles.toggle, showAttendanceHistory && styles.toggleActive]}
                  onPress={toggleAttendanceHistory}
                >
                  <View style={[styles.toggleButton, showAttendanceHistory && styles.toggleButtonActive]} />
                </TouchableOpacity>
              </View>
              
              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <Text style={styles.settingLabel}>Map Type</Text>
                  <Text style={styles.settingDescription}>Current: {mapType}</Text>
                </View>
                <TouchableOpacity
                  style={styles.settingButton}
                  onPress={toggleMapType}
                >
                  <Text style={styles.settingButtonText}>Change</Text>
                </TouchableOpacity>
              </View>
              
              <TouchableOpacity
                style={styles.settingItem}
                onPress={centerOnCurrentLocation}
              >
                <View style={styles.settingInfo}>
                  <Text style={styles.settingLabel}>Center on Location</Text>
                  <Text style={styles.settingDescription}>Move map to your current position</Text>
                </View>
                <Ionicons name="locate" size={20} color="#667eea" />
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.settingItem}
                onPress={loadAttendanceHistory}
              >
                <View style={styles.settingInfo}>
                  <Text style={styles.settingLabel}>Refresh Data</Text>
                  <Text style={styles.settingDescription}>Reload attendance history</Text>
                </View>
                <Ionicons name="refresh" size={20} color="#667eea" />
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Street View Modal */}
      <Modal
        animationType="slide"
        transparent={false}
        visible={showStreetView}
        onRequestClose={() => setShowStreetView(false)}
      >
        <View style={styles.streetViewContainer}>
          <View style={styles.streetViewHeader}>
            <TouchableOpacity
              style={styles.streetViewCloseButton}
              onPress={() => setShowStreetView(false)}
            >
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.streetViewTitle}>
              {streetViewLocation?.name || 'Street View'}
            </Text>
            <View style={styles.streetViewActions}>
              <TouchableOpacity
                style={styles.streetViewActionButton}
                onPress={() => {
                  if (streetViewLocation) {
                    // Open in external maps app
                    const url = Platform.OS === 'ios' 
                      ? `maps://maps.apple.com/?q=${streetViewLocation.latitude},${streetViewLocation.longitude}&t=k`
                      : `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${streetViewLocation.latitude},${streetViewLocation.longitude}`;
                    
                    Alert.alert(
                      'Open Street View',
                      'Open in external maps application?',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Open',
                          onPress: () => {
                            // In a real app, you would use Linking.openURL(url)
                            Alert.alert('Info', 'Would open external maps app with Street View');
                          }
                        }
                      ]
                    );
                  }
                }}
              >
                <Ionicons name="open-outline" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
          
          {/* Street View Content */}
          <View style={styles.streetViewContent}>
            {streetViewLocation && (
              <>
                <View style={styles.streetViewInfo}>
                  <Text style={styles.streetViewLocationText}>
                    📍 {streetViewLocation.name}
                  </Text>
                  <Text style={styles.streetViewCoordsText}>
                    {streetViewLocation.latitude.toFixed(6)}, {streetViewLocation.longitude.toFixed(6)}
                  </Text>
                </View>
                
                {/* Embedded Map View showing the location */}
                <MapView
                  style={styles.streetViewMap}
                  provider={PROVIDER_GOOGLE}
                  initialRegion={{
                    latitude: streetViewLocation.latitude,
                    longitude: streetViewLocation.longitude,
                    latitudeDelta: 0.001,
                    longitudeDelta: 0.001,
                  }}
                  mapType="satellite"
                  pitchEnabled={true}
                  rotateEnabled={true}
                  showsBuildings={true}
                >
                  <Marker
                    coordinate={{
                      latitude: streetViewLocation.latitude,
                      longitude: streetViewLocation.longitude,
                    }}
                    title={streetViewLocation.name}
                  >
                    <View style={styles.streetViewMarker}>
                      <Ionicons name="camera" size={24} color="#fff" />
                    </View>
                  </Marker>
                </MapView>
                
                {/* Street View Controls */}
                <View style={styles.streetViewControls}>
                  <Text style={styles.streetViewHint}>
                    🎥 Street View Preview
                  </Text>
                  <Text style={styles.streetViewDescription}>
                    This shows the satellite view of the location. Tap "Open" above to view actual Street View in your maps app.
                  </Text>
                  
                  <TouchableOpacity
                    style={styles.streetViewButton}
                    onPress={() => {
                      // Simulate street view functionality
                      Alert.alert(
                        'Street View',
                        `Street View for ${streetViewLocation.name}\n\nCoordinates: ${streetViewLocation.latitude.toFixed(6)}, ${streetViewLocation.longitude.toFixed(6)}\n\nIn a real implementation, this would show Google Street View imagery.`,
                        [
                          { text: 'OK' },
                          {
                            text: 'Open Maps',
                            onPress: () => {
                              Alert.alert('Info', 'Would open in external maps app');
                            }
                          }
                        ]
                      );
                    }}
                  >
                    <Ionicons name="eye" size={20} color="#fff" />
                    <Text style={styles.streetViewButtonText}>View Street View</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 40,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
    marginTop: 20,
    marginBottom: 10,
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 30,
  },
  retryButton: {
    backgroundColor: '#667eea',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  
  // Enhanced Header
  enhancedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.2)',
  },
  headerButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  
  // Enhanced Status Bar
  enhancedStatusBar: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  statusText: {
    fontSize: 16,
    fontWeight: '600',
  },
  distanceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  distanceText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
    fontWeight: '500',
  },
  accuracyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  accuracyIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  accuracyText: {
    fontSize: 11,
    color: '#666',
    fontWeight: '500',
  },
  accuracyBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  accuracyBadgeText: {
    fontSize: 9,
    color: '#fff',
    fontWeight: '700',
  },
  lastUpdateText: {
    fontSize: 10,
    color: '#999',
    fontStyle: 'italic',
  },
  
  // Floating Action Buttons
  floatingActions: {
    position: 'absolute',
    right: 20,
    top: 140,
    gap: 12,
    zIndex: 1000,
  },
  fab: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#667eea',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  
  // Map
  map: {
    flex: 1,
  },
  
  // Enhanced Markers
  currentLocationMarker: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#667eea',
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  currentLocationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  currentLocationPulse: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(102, 126, 234, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(102, 126, 234, 0.5)',
  },
  officeMarker: {
    width: 45,
    height: 45,
    borderRadius: 22.5,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    elevation: 5,
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  selectedOfficeMarker: {
    backgroundColor: '#FF9800',
    borderWidth: 4,
    transform: [{ scale: 1.2 }],
  },
  attendanceMarker: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  attendanceMarkerText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  searchModal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: SCREEN_HEIGHT * 0.8,
    paddingBottom: 20,
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  searchTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    margin: 20,
    paddingHorizontal: 15,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    height: 45,
    fontSize: 16,
    color: '#333',
  },
  searchResults: {
    flex: 1,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    marginHorizontal: 20,
    marginVertical: 5,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#eee',
  },
  searchResultIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
  },
  searchResultContent: {
    flex: 1,
  },
  searchResultName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  searchResultAddress: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  
  // Settings Modal
  settingsModal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: SCREEN_HEIGHT * 0.7,
    paddingBottom: 20,
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  settingsTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
  },
  settingsContent: {
    flex: 1,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  settingInfo: {
    flex: 1,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  settingDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  toggle: {
    width: 50,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#ddd',
    padding: 2,
    justifyContent: 'center',
  },
  toggleActive: {
    backgroundColor: '#667eea',
  },
  toggleButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#fff',
  },
  toggleButtonActive: {
    alignSelf: 'flex-end',
  },
  settingButton: {
    backgroundColor: '#667eea',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
  },
  settingButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default MapScreen;
