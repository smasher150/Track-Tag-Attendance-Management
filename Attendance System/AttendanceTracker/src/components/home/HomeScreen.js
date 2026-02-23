import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Dimensions
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import attendanceService from '../../services/attendanceService';
import locationService from '../../services/locationService';
import authService from '../../services/authService';
import faceVerificationService from '../../services/faceVerificationService';
import adminService from '../../services/adminService';
import FaceVerificationModal from '../face/FaceVerificationModal';

const { width } = Dimensions.get('window');

const HomeScreen = ({ navigation }) => {
  const [user, setUser] = useState(null);
  const [currentSession, setCurrentSession] = useState(null);
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [weeklyStats, setWeeklyStats] = useState(null);
  const [geofenceStatus, setGeofenceStatus] = useState('unknown');
  const [currentLocation, setCurrentLocation] = useState(null);
  const [currentAddress, setCurrentAddress] = useState(null);
  const [nearestOffice, setNearestOffice] = useState(null);
  const [recentAttendance, setRecentAttendance] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showFaceVerification, setShowFaceVerification] = useState(false);
  const [pendingCheckIn, setPendingCheckIn] = useState(null); // { location, office }

  useEffect(() => {
    initializeScreen();
    // Location tracking will be started manually when needed
  }, []);

  const initializeScreen = async () => {
    try {
      setLoading(true);
      
      // Initialize services
      await attendanceService.initialize();
      await faceVerificationService.initialize();
      
      // Get current user
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
      
      // Load attendance data
      await loadAttendanceData();
      
      // Update location status
      await updateLocationStatus();
      
    } catch (error) {
      console.error('Error initializing home screen:', error);
      Alert.alert('Error', 'Failed to load data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const setupLocationTracking = async () => {
    try {
      const hasPermission = await locationService.hasPermissions();
      if (!hasPermission) {
        const granted = await locationService.requestPermissions();
        if (!granted) {
          Alert.alert(
            'Location Permission Required',
            'Please enable location permissions for automatic attendance tracking.'
          );
          return;
        }
      }

      // Start location tracking
      await locationService.startTracking(
        handleLocationUpdate,
        handleGeofenceChange
      );
    } catch (error) {
      console.error('Error setting up location tracking:', error);
    }
  };

  const handleLocationUpdate = async (location, geofenceResult) => {
    setCurrentLocation(location);
    
    // Update user location in admin service for admin tracking
    if (user && user.id) {
      try {
        await adminService.updateUserLocation(user.id, location);
      } catch (error) {
        console.error('Error updating user location in admin service:', error);
      }
    }
    
    if (geofenceResult.isInside) {
      setNearestOffice(geofenceResult.office);
    } else {
      const nearest = locationService.findNearestOffice(location.latitude, location.longitude);
      setNearestOffice(nearest);
    }

    try {
      const address = await locationService.getFormattedAddress(location.latitude, location.longitude);
      if (address) {
        setCurrentAddress(address);
      }
    } catch (e) {
      console.error('Error updating formatted address on home screen:', e);
    }
  };

  const handleGeofenceChange = async (newStatus, office, previousStatus) => {
    console.log('📍 Geofence status changed:', { newStatus, previousStatus, office: office?.name });
    setGeofenceStatus(newStatus);
    
    try {
      if (newStatus === 'inside' && previousStatus === 'outside') {
        console.log('🎯 User entered office area - checking face verification requirements');
        
        // Check if face verification is enabled and user has registered face
        const currentUser = await authService.getCurrentUser();
        const faceVerificationEnabled = faceVerificationService.getEnabled();
        const hasRegisteredFace = currentUser && faceVerificationService.hasRegisteredFace(currentUser.id);
        
        console.log('🔍 Face verification check:', { 
          enabled: faceVerificationEnabled, 
          hasFace: hasRegisteredFace,
          userId: currentUser?.id 
        });

        if (faceVerificationEnabled && hasRegisteredFace) {
          console.log('📸 Triggering face verification modal');
          // Show face verification modal first
          setPendingCheckIn({ location: currentLocation, office });
          setShowFaceVerification(true);
        } else {
          console.log('⏭️ Skipping face verification - proceeding with auto check-in');
          // Skip face verification and proceed with check-in
          await performCheckIn(currentLocation, office);
        }
      } else if (newStatus === 'outside' && previousStatus === 'inside') {
        console.log('🚪 User left office area - auto check-out');
        // Auto check-out
        const checkOutRecord = await attendanceService.autoCheckOut(currentLocation);
        if (checkOutRecord) {
          setCurrentSession(null);
          Alert.alert(
            'Auto Check-Out',
            `You've been automatically checked out. Total hours: ${checkOutRecord.totalHours}`
          );
          await loadAttendanceData();
        }
      }
    } catch (error) {
      console.error('Error handling geofence change:', error);
    }
  };

  const performCheckIn = async (location, office) => {
    try {
      console.log('🚀 Starting check-in process:', { location, office: office?.name });
      const checkInRecord = await attendanceService.autoCheckIn(location, office);
      console.log('✅ Check-in successful:', checkInRecord);
      if (checkInRecord) {
        setCurrentSession(checkInRecord);
        Alert.alert(
          'Auto Check-In',
          `Welcome to ${office.name}! You've been automatically checked in.`
        );
        await loadAttendanceData();
        console.log('📊 Attendance data reloaded after check-in');
      }
    } catch (error) {
      console.error('❌ Error during check-in:', error);
      Alert.alert('Check-In Failed', error.message || 'Failed to check in. Please try again.');
    }
  };

  const handleFaceVerificationSuccess = async (result) => {
    if (pendingCheckIn) {
      await performCheckIn(pendingCheckIn.location, pendingCheckIn.office);
      setPendingCheckIn(null);
    }
  };

  const handleFaceVerificationFailed = (result) => {
    Alert.alert(
      'Verification Failed',
      result.reason || 'Face verification failed. Please try again or contact support.',
      [
        {
          text: 'Retry',
          onPress: () => setShowFaceVerification(true)
        },
        {
          text: 'Skip (Manual Check-In)',
          style: 'cancel',
          onPress: () => {
            setPendingCheckIn(null);
            setShowFaceVerification(false);
            navigation.navigate('Attendance');
          }
        }
      ]
    );
  };

  const loadAttendanceData = async () => {
    try {
      console.log('📊 Loading attendance data...');
      const session = attendanceService.getCurrentSession();
      setCurrentSession(session);
      console.log('📈 Current session:', session);
      
      const today = attendanceService.getTodayAttendance();
      setTodayAttendance(today);
      console.log('📅 Today attendance:', today);
      
      const weekly = attendanceService.getWeeklyAttendance();
      setWeeklyStats(weekly);
      console.log('📊 Weekly stats:', weekly);

      // Load recent attendance history (last few records)
      const allRecords = attendanceService.getAttendanceRecords();
      setRecentAttendance(allRecords.slice(0, 5));
      console.log('📜 Recent attendance records:', allRecords.slice(0, 5));
    } catch (error) {
      console.error('Error loading attendance data:', error);
    }
  };

  const updateLocationStatus = async () => {
    try {
      // First try to get current location
      await locationService.updateUserLocationWhenReady();
      
      const status = await locationService.getGeofenceStatus();
      setGeofenceStatus(status);
      
      const location = await locationService.getLastKnownLocation();
      if (location) {
        setCurrentLocation(location);
        const nearest = locationService.findNearestOffice(location.latitude, location.longitude);
        setNearestOffice(nearest);

        try {
          const address = await locationService.getFormattedAddress(location.latitude, location.longitude);
          if (address) {
            setCurrentAddress(address);
          }
        } catch (e) {
          console.error('Error loading formatted address on home screen:', e);
        }
      }
    } catch (error) {
      console.error('Error updating location status:', error);
      // Don't show alert for location errors - just log them
    }
  };

  const generateDummyData = async () => {
  try {
    Alert.alert(
      'Generate Dummy Data',
      'This will create sample attendance records for the last 30 days. Do you want to continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Generate',
          onPress: async () => {
            try {
              const records = await attendanceService.generateDummyData();
              await loadAttendanceData();
              Alert.alert(
                'Success',
                `Generated ${records.length} dummy attendance records! Check the Attendance tab to view them.`,
                [{ text: 'OK', onPress: () => navigation.navigate('Attendance') }]
              );
            } catch (error) {
              Alert.alert('Error', 'Failed to generate dummy data');
            }
          }
        }
      ]
    );
  } catch (error) {
    console.error('Error generating dummy data:', error);
    Alert.alert('Error', 'Failed to generate dummy data');
  }
};

const testFaceVerification = async () => {
  try {
    const currentUser = await authService.getCurrentUser();
    const faceVerificationEnabled = faceVerificationService.getEnabled();
    const hasRegisteredFace = currentUser && faceVerificationService.hasRegisteredFace(currentUser.id);
    
    if (!hasRegisteredFace) {
      Alert.alert(
        'Face Not Registered',
        'Please register your face first in Profile Settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Go to Profile', onPress: () => navigation.navigate('Profile') }
        ]
      );
      return;
    }
    
    if (!faceVerificationEnabled) {
      Alert.alert('Face Verification Disabled', 'Face verification is currently disabled.');
      return;
    }
    
    // Simulate entering office for testing
    const mockOffice = {
      id: 'test_office',
      name: 'Test Office',
      latitude: currentLocation?.latitude || 40.7128,
      longitude: currentLocation?.longitude || -74.0060,
      address: 'Test Location'
    };
    
    setPendingCheckIn({ location: currentLocation, office: mockOffice });
    setShowFaceVerification(true);
  } catch (error) {
    console.error('Error testing face verification:', error);
    Alert.alert('Error', 'Failed to test face verification');
  }
};

const handleLocationCardPress = async () => {
  try {
    if (!currentLocation) {
      // Try to setup location tracking if no location is available
      await setupLocationTracking();
      // Update location status after attempting to get location
      await updateLocationStatus();
    } else {
      // If location is available, just refresh it
      await updateLocationStatus();
    }
  } catch (error) {
    console.error('Error handling location card press:', error);
  }
};

const onRefresh = async () => {
  setRefreshing(true);
  await initializeScreen();
  setRefreshing(false);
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

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString([], {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <Text style={styles.welcomeText}>Welcome to MarkMe,</Text>
          <Text style={styles.userName}>{user?.name || 'User'}</Text>
          <Text style={styles.dateText}>{formatDate(new Date().toISOString())}</Text>
        </View>
      </LinearGradient>

      {/* Enhanced Location Status Card */}
      <TouchableOpacity 
        style={styles.statusCard}
        onPress={handleLocationCardPress}
        activeOpacity={0.7}
      >
        <View style={styles.statusHeader}>
          <Ionicons 
            name="location" 
            size={24} 
            color={currentLocation ? '#4CAF50' : '#9E9E9E'} 
          />
          <View style={styles.locationTextContainer}>
            <Text style={[styles.statusText, { color: currentLocation ? '#4CAF50' : '#9E9E9E' }]}>
              {currentLocation ? 'Location Available' : 'Location Unknown'}
            </Text>
            {currentLocation && currentAddress && (
              <Text style={styles.locationCoords}>
                {currentAddress}
              </Text>
            )}
            {currentLocation && !currentAddress && (
              <Text style={styles.locationCoords}>
                {currentLocation.latitude.toFixed(6)}, {currentLocation.longitude.toFixed(6)}
              </Text>
            )}
            {currentLocation && (
              <Text style={styles.locationAccuracy}>
                Accuracy: ±{Math.round(currentLocation.accuracy || 0)}m
              </Text>
            )}
          </View>
        </View>
        
        {nearestOffice && (
          <View style={styles.officeInfo}>
            <Text style={styles.officeText}>
              Nearest: {nearestOffice.name}
            </Text>
            <Text style={styles.distanceText}>
              {nearestOffice.distance != null
                ? `${(nearestOffice.distance / 1000).toFixed(2)} km away`
                : 'Current location'}
            </Text>
          </View>
        )}
        
        {/* Geofence Status */}
        <View style={styles.geofenceStatus}>
          <View style={styles.geofenceIndicator}>
            <View style={[styles.geofenceDot, { backgroundColor: getStatusColor() }]} />
            <Text style={[styles.geofenceText, { color: getStatusColor() }]}>
              {getStatusText()}
            </Text>
          </View>
          {!currentLocation && (
            <Text style={styles.tapHint}>
              Tap to enable location services
            </Text>
          )}
        </View>
      </TouchableOpacity>

      {/* Current Session Card */}
      {currentSession ? (
        <View style={styles.sessionCard}>
          <View style={styles.sessionHeader}>
            <Ionicons name="time" size={24} color="#4CAF50" />
            <Text style={styles.sessionTitle}>Currently Checked In</Text>
          </View>
          <Text style={styles.sessionTime}>
            Since: {formatTime(currentSession.timestamp)}
          </Text>
          <Text style={styles.sessionLocation}>
            {currentSession.office?.name || currentSession.locationName || 'Unknown Location'}
          </Text>
          <Text style={styles.sessionType}>
            {currentSession.type === 'auto' ? 'Automatic' : 'Manual'} Check-in
          </Text>
        </View>
      ) : (
        <View style={styles.sessionCard}>
          <View style={styles.sessionHeader}>
            <Ionicons name="time-outline" size={24} color="#9E9E9E" />
            <Text style={styles.sessionTitle}>Not Checked In</Text>
          </View>
          <Text style={styles.sessionSubtext}>
            You're currently not checked in for today
          </Text>
        </View>
      )}

      {/* Test Face Verification Button */}
      <TouchableOpacity style={styles.testButton} onPress={testFaceVerification}>
        <Ionicons name="person-circle-outline" size={20} color="#667eea" />
        <Text style={styles.testButtonText}>Test Face Verification</Text>
      </TouchableOpacity>

      {/* Today's Attendance */}
      <View style={styles.attendanceCard}>
        <Text style={styles.cardTitle}>Today's Attendance</Text>
        {todayAttendance ? (
          <View style={styles.attendanceDetails}>
            <View style={styles.attendanceRow}>
              <Text style={styles.attendanceLabel}>Check In:</Text>
              <Text style={styles.attendanceValue}>
                {formatTime(todayAttendance.checkIn.timestamp)}
              </Text>
            </View>
            {todayAttendance.checkOut && (
              <>
                <View style={styles.attendanceRow}>
                  <Text style={styles.attendanceLabel}>Check Out:</Text>
                  <Text style={styles.attendanceValue}>
                    {formatTime(todayAttendance.checkOut.timestamp)}
                  </Text>
                </View>
                <View style={styles.attendanceRow}>
                  <Text style={styles.attendanceLabel}>Total Hours:</Text>
                  <Text style={[styles.attendanceValue, styles.hoursValue]}>
                    {`${todayAttendance.totalHours}h`}
                  </Text>
                </View>
              </>
            )}
          </View>
        ) : (
          <Text style={styles.noAttendanceText}>No attendance record for today</Text>
        )}
      </View>

      {/* Weekly Stats */}
      {weeklyStats && (
        <View style={styles.statsCard}>
          <Text style={styles.cardTitle}>This Week</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{weeklyStats.daysWorked}</Text>
              <Text style={styles.statLabel}>Days Worked</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{`${weeklyStats.totalHours}h`}</Text>
              <Text style={styles.statLabel}>Total Hours</Text>
            </View>
          </View>
        </View>
      )}

      {/* Recent Attendance History */}
      {recentAttendance && recentAttendance.length > 0 && (
        <View style={styles.recentCard}>
          <Text style={styles.cardTitle}>Recent Attendance</Text>
          {recentAttendance.map(record => (
            <View key={record.id} style={styles.recentItem}>
              <View style={styles.recentHeader}>
                <Text style={styles.recentDate}>{formatDate(record.date)}</Text>
                <Text style={styles.recentTotal}>
                  {`${(record.totalHours || 0).toFixed(2)}h`}
                </Text>
              </View>
              <View style={styles.recentRow}>
                <View style={styles.recentCol}>
                  <Text style={styles.recentLabel}>Check In</Text>
                  <Text style={styles.recentValue}>
                    {record.checkIn ? formatTime(record.checkIn.timestamp) : '—'}
                  </Text>
                </View>
                <View style={styles.recentCol}>
                  <Text style={styles.recentLabel}>Check Out</Text>
                  <Text style={styles.recentValue}>
                    {record.checkOut ? formatTime(record.checkOut.timestamp) : '—'}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Face Verification Modal */}
      <FaceVerificationModal
        visible={showFaceVerification}
        onClose={() => {
          setShowFaceVerification(false);
          setPendingCheckIn(null);
        }}
        onVerified={handleFaceVerificationSuccess}
        onFailed={handleFaceVerificationFailed}
        officeName={pendingCheckIn?.office?.name || 'your workplace'}
        mode="verify"
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 18,
    color: '#666',
  },
  header: {
    paddingTop: 60,
    paddingBottom: 30,
    paddingHorizontal: 20,
  },
  headerContent: {
    alignItems: 'center',
  },
  welcomeText: {
    fontSize: 18,
    color: '#fff',
    opacity: 0.9,
  },
  userName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 5,
  },
  dateText: {
    fontSize: 16,
    color: '#fff',
    opacity: 0.8,
    marginTop: 5,
  },
  statusCard: {
    backgroundColor: '#fff',
    margin: 20,
    marginTop: -20,
    borderRadius: 15,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 15,
  },
  locationTextContainer: {
    flex: 1,
    marginLeft: 10,
  },
  locationCoords: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
    fontFamily: 'monospace',
  },
  locationAccuracy: {
    fontSize: 11,
    color: '#999',
    marginTop: 1,
  },
  geofenceStatus: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  geofenceIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  geofenceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  geofenceText: {
    fontSize: 14,
    fontWeight: '500',
  },
  tapHint: {
    fontSize: 12,
    color: '#667eea',
    marginTop: 5,
    fontStyle: 'italic',
  },
  statusText: {
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 10,
  },
  officeInfo: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  officeText: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  distanceText: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  sessionCard: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 15,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sessionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  sessionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 10,
    color: '#333',
  },
  sessionTime: {
    fontSize: 16,
    color: '#4CAF50',
    fontWeight: '500',
    marginBottom: 5,
  },
  sessionLocation: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  sessionType: {
    fontSize: 12,
    color: '#999',
  },
  sessionSubtext: {
    fontSize: 14,
    color: '#666',
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f0f4ff',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#667eea',
  },
  testButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#667eea',
    marginLeft: 8,
  },
  attendanceCard: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 15,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  attendanceDetails: {
    marginTop: 10,
  },
  attendanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  attendanceLabel: {
    fontSize: 16,
    color: '#666',
  },
  attendanceValue: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  hoursValue: {
    color: '#4CAF50',
    fontWeight: '600',
  },
  noAttendanceText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  statsCard: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 15,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#667eea',
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
  },
  recentCard: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 15,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  recentItem: {
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 10,
    marginTop: 10,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  recentDate: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  recentTotal: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4CAF50',
  },
  recentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  recentCol: {
    flex: 1,
  },
  recentLabel: {
    fontSize: 12,
    color: '#999',
  },
  recentValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
    marginTop: 2,
  },
});

export default HomeScreen;
