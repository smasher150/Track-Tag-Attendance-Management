import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ActivityIndicator,
  Dimensions,
  Modal,
  TextInput
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import adminService from '../../services/adminService';
import authService from '../../services/authService';
import locationService from '../../services/locationService';
import leaveService from '../../services/leaveService';
import { MapView, Marker, Circle } from '../map/MapViewWrapper';

const { width } = Dimensions.get('window');

const AdminScreen = ({ navigation }) => {
  const [studentsData, setStudentsData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showMap, setShowMap] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [showReasonModal, setShowReasonModal] = useState(false);
  const [pendingStatusChange, setPendingStatusChange] = useState(null);
  const [reasonText, setReasonText] = useState('');
  const [pendingRequests, setPendingRequests] = useState([]);
  const [processingRequest, setProcessingRequest] = useState({});
  const [pendingLeaveRequests, setPendingLeaveRequests] = useState([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [officeSettings, setOfficeSettings] = useState([]);
  const [showStudentList, setShowStudentList] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    checkAdminAccess();
    loadData();
    loadOfficeSettings();
    
    // Refresh data every 30 seconds
    const interval = setInterval(() => {
      loadData(false);
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const checkAdminAccess = async () => {
    try {
      const user = await authService.getCurrentUser();
      setCurrentUser(user);
      
      if (!user || user.role !== 'admin') {
        Alert.alert(
          'Access Denied',
          'You do not have permission to access this page.',
          [
            {
              text: 'OK',
              onPress: () => navigation.goBack()
            }
          ]
        );
      }
    } catch (error) {
      console.error('Error checking admin access:', error);
      navigation.goBack();
    }
  };


  const loadOfficeSettings = async () => {
    try {
      const offices = locationService.getOfficeLocations();
      setOfficeSettings(offices.map(o => ({ ...o })));
    } catch (error) {
      console.error('Error loading office settings:', error);
    }
  };

  const loadData = async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }

      console.log('DEBUG: Admin dashboard - Starting data load...');
      await adminService.initialize();
      const data = await adminService.getAllStudentsWithAdminData();
      const attendanceSummary = await adminService.getAttendanceSummary();
      const requests = await adminService.getPendingRegistrationRequests();
      
      console.log('DEBUG: Admin dashboard data loaded:');
      console.log('  - Registration requests:', requests.length);
      console.log('  - Students:', data.length);
      
      // Log registration request details for debugging
      requests.forEach((request, index) => {
        console.log(`DEBUG: Registration request ${index + 1}:`, {
          id: request.id,
          email: request.email,
          name: request.name,
          status: request.status,
          requestedAt: new Date(request.requestedAt).toLocaleString()
        });
      });
      
      const leaveRequests = await leaveService.getPendingRequests();

      setStudentsData(data);
      setSummary(attendanceSummary);
      setPendingRequests(requests);
      setPendingLeaveRequests(leaveRequests);
      
      console.log('DEBUG: Admin dashboard - State updated successfully');
    } catch (error) {
      console.error('DEBUG: Error loading admin data:', error);
      Alert.alert('Error', 'Failed to load student data. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData(false);
  }, []);

  const formatTime = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };


  const handleAcceptRequest = async (requestId) => {
    try {
      setProcessingRequest(prev => ({ ...prev, [requestId]: true }));
      await adminService.acceptRegistrationRequest(requestId);
      await loadData(false);
      Alert.alert('Success', 'Registration request accepted successfully.');
    } catch (error) {
      console.error('Error accepting request:', error);
      Alert.alert('Error', error.message || 'Failed to accept request.');
    } finally {
      setProcessingRequest(prev => ({ ...prev, [requestId]: false }));
    }
  };

  const handleRejectRequest = async (requestId) => {
    Alert.alert(
      'Reject Registration Request',
      'Are you sure you want to reject this registration request?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            try {
              setProcessingRequest(prev => ({ ...prev, [requestId]: true }));
              await adminService.rejectRegistrationRequest(requestId);
              await loadData(false);
              Alert.alert('Success', 'Registration request rejected.');
            } catch (error) {
              console.error('Error rejecting request:', error);
              Alert.alert('Error', error.message || 'Failed to reject request.');
            } finally {
              setProcessingRequest(prev => ({ ...prev, [requestId]: false }));
            }
          }
        }
      ]
    );
  };

  const handleDeleteUser = (studentData) => {
    const { student } = studentData;
    setUserToDelete(student);
    setShowDeleteConfirm(true);
  };

  const handleUpdateOfficeRadius = async (officeId, radius) => {
    try {
      await locationService.setOfficeRadius(officeId, radius);
      await loadOfficeSettings();
      Alert.alert('Geofence Updated', `Radius updated to ${radius} meters.`);
    } catch (error) {
      console.error('Error updating office radius:', error);
      Alert.alert('Error', 'Failed to update office radius');
    }
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;

    try {
      await adminService.deleteUser(userToDelete.id);
      await loadData(false);
      Alert.alert('Success', `User ${userToDelete.name} has been deleted successfully.`);
    } catch (error) {
      console.error('Error deleting user:', error);
      Alert.alert('Error', error.message || 'Failed to delete user.');
    } finally {
      setShowDeleteConfirm(false);
      setUserToDelete(null);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'present':
        return '#4CAF50';
      case 'absent':
        return '#F44336';
      default:
        return '#9E9E9E';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'present':
        return 'checkmark-circle';
      case 'absent':
        return 'close-circle';
      default:
        return 'help-circle';
    }
  };

  const handleStudentPress = (studentData) => {
    setSelectedStudent(studentData);
    setShowMap(true);
  };

  const renderStudentCard = (studentData, index) => {
    const { student, geofence, location } = studentData;
    const locationStatus = geofence.isInside ? 'present' : 'absent';
    const statusColor = geofence.isInside ? '#4CAF50' : '#FF9800';
    const statusIcon = geofence.isInside ? 'checkmark-circle' : 'location';

    return (
      <TouchableOpacity
        key={`student-card-${student.id}-${index}`}
        style={[styles.studentCard, { backgroundColor: '#ffffff' }]}
        onPress={() => handleStudentPress(studentData)}
        activeOpacity={0.7}
      >
        <View style={styles.studentHeader}>
          <View style={styles.studentInfo}>
            <Text style={[styles.studentName, { color: '#333333' }]}>
              {student.name}
            </Text>
            <Text style={[styles.studentEmail, { color: '#666666' }]}>
              {student.email}
            </Text>
            <Text style={[styles.studentDept, { color: '#666666' }]}>
              {student.department || 'N/A'}
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: `${statusColor}20` }]}>
            <Ionicons name={statusIcon} size={24} color={statusColor} />
            <Text style={[styles.statusText, { color: statusColor }]}>
              {geofence.isInside ? 'IN OFFICE' : 'OUTSIDE'}
            </Text>
          </View>
        </View>

        <View style={styles.studentDetails}>
          <View style={styles.detailSection}>
            <View style={styles.detailItem}>
              <Ionicons name="location" size={16} color={geofence.isInside ? '#4CAF50' : '#9E9E9E'} />
              <Text style={[styles.detailLabel, { color: '#666666' }]}>
                Location:
              </Text>
              <Text style={[styles.detailValue, { color: '#333333' }]}>
                {geofence.isInside 
                  ? `Inside ${geofence.office?.name || 'Office'}` 
                  : location?.isStale 
                    ? 'Location Stale' 
                    : location 
                      ? 'Outside Office' 
                      : 'No Location'}
              </Text>
            </View>

            {location && (
              <View style={styles.detailItem}>
                <Ionicons name="time" size={16} color={'#666666'} />
                <Text style={[styles.detailLabel, { color: '#666666' }]}>
                  Last Updated:
                </Text>
                <Text style={[styles.detailValue, { color: '#333333' }]}>
                  {formatTime(location.lastUpdated)}
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.locationHint}>
          <Ionicons name="map" size={16} color={'#667eea'} />
          <Text style={[styles.locationHintText, { color: '#667eea' }]}>
            Tap to view on map
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading && studentsData.length === 0) {
    return (
      <View style={[styles.container, styles.centerContent, { backgroundColor: '#ffffff' }]}>
        <ActivityIndicator size="large" color={'#667eea'} />
        <Text style={[styles.loadingText, { color: '#666666' }]}>
          Loading student data...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: '#ffffff' }]}>
      <LinearGradient
        colors={['#667eea', '#764ba2', '#8B5CF6']}
        style={styles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle}>Admin Dashboard</Text>
            <Text style={styles.headerSubtitle}>Student Attendance Monitor</Text>
          </View>
          <TouchableOpacity
            onPress={onRefresh}
            style={styles.refreshButton}
          >
            <Ionicons name="refresh" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={'#667eea'}
          />
        }
      >
        {/* Map View Button */}
        <View style={[styles.requestsSection, { backgroundColor: '#ffffff' }]}>
          <TouchableOpacity
            style={[styles.mapViewButton, { backgroundColor: '#667eea' }]}
            onPress={() => setShowMap(true)}
          >
            <Ionicons name="map" size={20} color="#fff" />
            <Text style={styles.mapViewButtonText}>View Student Locations Map</Text>
          </TouchableOpacity>
        </View>

        {/* Office Geofence Settings */}
        {officeSettings.length > 0 && (
          <View style={[styles.requestsSection, { backgroundColor: '#ffffff' }] }>
            <Text style={[styles.sectionTitle, { color: '#333333' }]}>Office Geofence Settings</Text>
            {officeSettings.map(office => (
              <View key={office.id} style={[styles.requestCard, { backgroundColor: '#ffffff' }] }>
                <View style={styles.requestHeader}>
                  <View style={styles.requestInfo}>
                    <Text style={[styles.requestName, { color: '#333333' }]}>
                      {office.name}
                    </Text>
                    <Text style={[styles.requestDept, { color: '#666666' }]}>
                      Current radius: {office.radius} meters
                    </Text>
                  </View>
                </View>
                <View style={styles.requestActions}>
                  {[100, 200, 300].map(value => (
                    <TouchableOpacity
                      key={value}
                      style={[
                        styles.requestButton,
                        value === office.radius ? styles.acceptButton : styles.rejectButton,
                      ]}
                      onPress={() => handleUpdateOfficeRadius(office.id, value)}
                    >
                      <Text style={styles.requestButtonText}>{value}m</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Registration Requests */}
        <View style={[styles.requestsSection, { backgroundColor: '#ffffff' }]}>
          <Text style={[styles.sectionTitle, { color: '#333333' }]}>
            Pending Registration Requests ({pendingRequests.length})
          </Text>
          
          {pendingRequests.length > 0 ? (
            pendingRequests.map((request) => (
              <View key={request.id} style={[styles.requestCard, { backgroundColor: '#ffffff' }]}>
                <View style={styles.requestHeader}>
                  <View style={styles.requestInfo}>
                    <Text style={[styles.requestName, { color: '#333333' }]}>
                      {request.name}
                    </Text>
                    <Text style={[styles.requestEmail, { color: '#666666' }]}>
                      {request.email}
                    </Text>
                    <Text style={[styles.requestDept, { color: '#666666' }]}>
                      {request.department || 'N/A'} • {request.phone}
                    </Text>
                    {request.deviceInfo && (
                      <View style={styles.deviceInfo}>
                        <Text style={[styles.deviceInfoText, { color: '#666666' }]}>
                          Device: {request.deviceInfo.platform}
                        </Text>
                        <Text style={[styles.deviceInfoText, { color: '#666666' }]}>
                          Device ID: {request.deviceInfo.deviceId}
                        </Text>
                      </View>
                    )}
                    <Text style={[styles.requestDate, { color: '#666666' }]}>
                      Requested: {formatDate(request.requestedAt)}
                    </Text>
                  </View>
                </View>
                <View style={styles.requestActions}>
                  <TouchableOpacity
                    style={[styles.requestButton, styles.rejectButton]}
                    onPress={() => handleRejectRequest(request.id)}
                    disabled={processingRequest[request.id]}
                  >
                    {processingRequest[request.id] ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Ionicons name="close-circle" size={18} color="#fff" />
                        <Text style={styles.requestButtonText}>Reject</Text>
                      </>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.requestButton, styles.acceptButton]}
                    onPress={() => handleAcceptRequest(request.id)}
                    disabled={processingRequest[request.id]}
                  >
                    {processingRequest[request.id] ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Ionicons name="checkmark-circle" size={18} color="#fff" />
                        <Text style={styles.requestButtonText}>Accept</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="person-add-outline" size={64} color={'#666666'} />
              <Text style={[styles.emptyText, { color: '#666666' }]}>
                No registration requests pending
              </Text>
              <Text style={[styles.emptySubText, { color: '#666666' }]}>
                Registration requests will appear here when new users sign up
              </Text>
            </View>
          )}
        </View>

        <View style={styles.studentsSection}>
          <Text style={[styles.sectionTitle, { color: '#333333' }]}>
            Students ({studentsData.length})
          </Text>
          {studentsData.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={64} color={'#666666'} />
              <Text style={[styles.emptyText, { color: '#666666' }]}>
                No students found
              </Text>
            </View>
          ) : (
            studentsData.map((studentData, index) => renderStudentCard(studentData, index))
          )}
        </View>
      </ScrollView>

      {/* Enhanced Map View */}
      {showMap && (
        <View style={styles.mapModal}>
          <View style={[styles.mapHeader, { backgroundColor: '#ffffff' }]}>
            <Text style={[styles.mapTitle, { color: '#333333' }]}>
              Student Locations Map
            </Text>
            <TouchableOpacity
              onPress={() => {
                setShowMap(false);
                setSelectedStudent(null);
              }}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={24} color={'#333333'} />
            </TouchableOpacity>
          </View>
          
          {/* Map Controls */}
          <View style={[styles.mapControls, { backgroundColor: '#ffffff' }]}>
            <TouchableOpacity
              style={[styles.mapControlButton, { backgroundColor: '#667eea' }]}
              onPress={() => setShowStudentList(!showStudentList)}
            >
              <Ionicons name="list" size={16} color="#fff" />
              <Text style={styles.mapControlText}>Student List</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.mapControlButton, { backgroundColor: '#667eea' }]}
              onPress={() => setShowFilters(!showFilters)}
            >
              <Ionicons name="filter" size={16} color="#fff" />
              <Text style={styles.mapControlText}>Filters</Text>
            </TouchableOpacity>
          </View>

          <MapView
            style={styles.map}
            region={{
              latitude: 12.970500,
              longitude: 80.042806,
              latitudeDelta: 0.05,
              longitudeDelta: 0.05,
            }}
          >
            {/* Office Geofences */}
            {officeSettings.map(office => (
              <Circle
                key={`office-${office.id}`}
                center={{
                  latitude: office.latitude,
                  longitude: office.longitude,
                }}
                radius={office.radius}
                strokeColor="rgba(102, 126, 234, 0.5)"
                fillColor="rgba(102, 126, 234, 0.1)"
                strokeWidth={2}
              />
            ))}

            {/* Student Markers - Admin Only */}
            {studentsData
              .filter(student => student.location && !student.location.isStale)
              .map((studentData, index) => (
                <Marker
                  key={`student-marker-${studentData.student.id}-${index}`}
                  coordinate={{
                    latitude: studentData.location.latitude,
                    longitude: studentData.location.longitude,
                  }}
                  onPress={() => {
                    // Show student location details when admin taps the icon
                    setSelectedStudent(studentData);
                  }}
                >
                  <View style={[
                    styles.adminStudentMarker,
                    { backgroundColor: studentData.geofence.isInside ? '#4CAF50' : '#FF9800' }
                  ]}>
                    <Ionicons 
                      name="person" 
                      size={14} 
                      color="#fff" 
                    />
                  </View>
                </Marker>
              ))}
          </MapView>

          <>
          {/* Student List Sidebar */}
          {showStudentList && (
            <View style={[styles.studentListSidebar, { backgroundColor: '#ffffff' }]}>
              <Text style={[styles.sidebarTitle, { color: '#333333' }]}>
                Students ({studentsData.length})
              </Text>
              <ScrollView style={styles.studentListScroll}>
                {studentsData.map((studentData, index) => (
                  <TouchableOpacity
                    key={`list-item-${studentData.student.id}-${index}`}
                    style={[
                      styles.studentListItem,
                      { backgroundColor: '#ffffff' },
                      selectedStudent?.student.id === studentData.student.id && { 
                        backgroundColor: '#667eea' + '20' 
                      }
                    ]}
                    onPress={() => setSelectedStudent(studentData)}
                  >
                    <View style={styles.studentListItemContent}>
                      <View style={[
                        styles.studentStatusDot,
                        { backgroundColor: studentData.geofence.isInside ? '#4CAF50' : '#FF9800' }
                      ]} />
                      <View style={styles.studentListItemText}>
                        <Text style={[styles.studentListItemName, { color: '#333333' }]}>
                          {studentData.student.name}
                        </Text>
                        <Text style={[styles.studentListItemDept, { color: '#666666' }]}>
                          {studentData.student.department || 'N/A'}
                        </Text>
                        <Text style={[styles.studentListItemStatus, { color: '#666666' }]}>
                          {studentData.geofence.isInside ? 'In Office' : 'Outside'}
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={'#666666'} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Selected Student Location Details - Admin Only */}
          {selectedStudent && (
            <View style={[styles.selectedStudentPopup, { backgroundColor: '#ffffff' }]}>
              <View style={styles.locationDetailHeader}>
                <Text style={[styles.locationDetailTitle, { color: '#333333' }]}>
                  Student Location Details
                </Text>
                <TouchableOpacity
                  onPress={() => setSelectedStudent(null)}
                  style={styles.closeLocationButton}
                >
                  <Ionicons name="close" size={20} color={'#666666'} />
                </TouchableOpacity>
              </View>
              
              <View style={styles.studentLocationInfo}>
                <View style={styles.studentInfoRow}>
                  <View style={[
                    styles.studentAvatar,
                    { backgroundColor: '#667eea' }
                  ]}>
                    <Text style={styles.studentAvatarText}>
                      {selectedStudent.student.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.studentDetails}>
                    <Text style={[styles.studentName, { color: '#333333' }]}>
                      {selectedStudent.student.name}
                    </Text>
                    <Text style={[styles.studentEmail, { color: '#666666' }]}>
                      {selectedStudent.student.email}
                    </Text>
                    <Text style={[styles.studentDept, { color: '#666666' }]}>
                      {selectedStudent.student.department || 'N/A'}
                    </Text>
                  </View>
                </View>
                
                <View style={styles.locationInfo}>
                  <View style={[
                    styles.locationStatusBadge,
                    { backgroundColor: selectedStudent.geofence.isInside ? '#4CAF50' : '#FF9800' }
                  ]}>
                    <Ionicons 
                      name={selectedStudent.geofence.isInside ? 'checkmark-circle' : 'location' } 
                      size={16} 
                      color="#fff" 
                    />
                    <Text style={styles.locationStatusText}>
                      {selectedStudent.geofence.isInside ? 'IN OFFICE' : 'OUTSIDE OFFICE'}
                    </Text>
                  </View>
                  
                  {selectedStudent.location && (
                    <View style={styles.locationDetails}>
                      <View style={styles.locationDetailItem}>
                        <Ionicons name="pin" size={16} color={'#667eea'} />
                        <Text style={[styles.locationDetailText, { color: '#333333' }]}>
                          Lat: {selectedStudent.location.latitude.toFixed(6)}
                        </Text>
                      </View>
                      <View style={styles.locationDetailItem}>
                        <Ionicons name="pin" size={16} color={'#667eea'} />
                        <Text style={[styles.locationDetailText, { color: '#333333' }]}>
                          Lng: {selectedStudent.location.longitude.toFixed(6)}
                        </Text>
                      </View>
                      <View style={styles.locationDetailItem}>
                        <Ionicons name="time" size={16} color={'#666666'} />
                        <Text style={[styles.locationDetailText, { color: '#666666' }]}>
                          Updated: {formatTime(selectedStudent.location.lastUpdated)}
                        </Text>
                      </View>
                      {selectedStudent.geofence.isInside && selectedStudent.geofence.office && (
                        <View style={styles.locationDetailItem}>
                          <Ionicons name="business" size={16} color="#4CAF50" />
                          <Text style={[styles.locationDetailText, { color: '#333333' }]}>
                            {selectedStudent.geofence.office.name}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                </View>
              </View>
              
              <TouchableOpacity
                style={[styles.viewProfileButton, { backgroundColor: '#667eea' }]}
                onPress={() => navigation.navigate('Profile', { student: selectedStudent.student })}
              >
                <Ionicons name="person" size={16} color="#fff" />
                <Text style={styles.viewProfileButtonText}>View Full Profile</Text>
              </TouchableOpacity>
            </View>
          )}
          </>
        </View>
      )}


      {/* Delete Confirmation Modal */}
      <Modal
        visible={showDeleteConfirm}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowDeleteConfirm(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.deleteModal, { backgroundColor: '#ffffff' }]}>
            <Ionicons name="warning" size={64} color="#F44336" />
            <Text style={[styles.deleteModalTitle, { color: '#333333' }]}>
              Delete User Profile
            </Text>
            <Text style={[styles.deleteModalText, { color: '#666666' }]}>
              Are you sure you want to delete {userToDelete?.name}'s profile? This action cannot be undone and will remove all their attendance records.
            </Text>
            <View style={styles.deleteModalButtons}>
              <TouchableOpacity
                style={[styles.deleteModalButton, styles.cancelDeleteButton, { borderColor: '#666666' }]}
                onPress={() => {
                  setShowDeleteConfirm(false);
                  setUserToDelete(null);
                }}
              >
                <Text style={[styles.deleteModalButtonText, { color: '#666666' }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.deleteModalButton, styles.confirmDeleteButton]}
                onPress={confirmDeleteUser}
              >
                <Text style={styles.deleteModalButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingTop: 50,
    paddingBottom: 25,
    paddingHorizontal: 20,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  headerTextContainer: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#fff',
    textShadow: '0 2px 4px rgba(0,0,0,0.3)',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.9,
    marginTop: 4,
    fontWeight: '500',
  },
  refreshButton: {
    padding: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  summaryContainer: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  summaryTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  summaryItem: {
    width: '48%',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryValue: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
  summaryDetails: {
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    paddingTop: 12,
    marginTop: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailText: {
    marginLeft: 8,
    fontSize: 14,
  },
  studentsSection: {
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  studentCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  studentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  studentEmail: {
    fontSize: 14,
    marginBottom: 2,
  },
  studentDept: {
    fontSize: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    marginLeft: 6,
    fontSize: 12,
    fontWeight: 'bold',
  },
  studentDetails: {
    marginTop: 12,
  },
  detailSection: {
    marginBottom: 12,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailLabel: {
    fontSize: 14,
    marginLeft: 8,
    width: 90,
  },
  detailValue: {
    fontSize: 14,
    flex: 1,
  },
  locationHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  locationHintText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  hoursContainer: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  hoursText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerText: {
    marginLeft: 6,
    fontSize: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    marginTop: 16,
  },
  mapModal: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.9)',
    zIndex: 1000,
  },
  mapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 50,
  },
  mapTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 8,
  },
  map: {
    flex: 1,
  },
  mapControls: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
  },
  mapControlButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    gap: 6,
  },
  mapControlText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  adminStudentMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 6,
  },
  studentListSidebar: {
    position: 'absolute',
    top: 120,
    left: 16,
    width: 280,
    height: 400,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  sidebarTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  studentListScroll: {
    flex: 1,
  },
  studentListItem: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  studentListItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  studentStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 12,
  },
  studentListItemText: {
    flex: 1,
  },
  studentListItemName: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  studentListItemDept: {
    fontSize: 12,
    marginBottom: 2,
  },
  studentListItemStatus: {
    fontSize: 12,
  },
  selectedStudentPopup: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  profileLink: {
    flexDirection: 'column',
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  profileAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  profileAvatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  profileEmail: {
    fontSize: 14,
    marginBottom: 2,
  },
  profileDept: {
    fontSize: 12,
  },
  profileStatus: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  locationText: {
    fontSize: 12,
  },
  locationDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  locationDetailTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  closeLocationButton: {
    padding: 4,
  },
  studentLocationInfo: {
    marginBottom: 16,
  },
  studentInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  studentAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  studentAvatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  studentDetails: {
    flex: 1,
  },
  studentName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  studentEmail: {
    fontSize: 14,
    marginBottom: 2,
  },
  studentDept: {
    fontSize: 12,
  },
  locationInfo: {
    marginBottom: 16,
  },
  locationStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
    marginBottom: 12,
  },
  locationStatusText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  locationDetails: {
    gap: 8,
  },
  locationDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locationDetailText: {
    fontSize: 14,
  },
  viewProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
  },
  viewProfileButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  mapViewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 12,
  },
  mapViewButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  adminActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  adminActionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  reasonModal: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  reasonModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  reasonModalSubtitle: {
    fontSize: 14,
    marginBottom: 16,
  },
  reasonInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 100,
    marginBottom: 20,
  },
  reasonModalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  reasonButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reasonButtonCancel: {
    borderWidth: 1,
  },
  reasonButtonSubmit: {
    // backgroundColor handled inline
  },
  reasonButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  requestsSection: {
    marginBottom: 20,
    borderRadius: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  requestCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  requestHeader: {
    marginBottom: 12,
  },
  requestInfo: {
    flex: 1,
  },
  requestName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  requestEmail: {
    fontSize: 14,
    marginBottom: 2,
  },
  requestDept: {
    fontSize: 12,
    marginBottom: 4,
  },
  requestDate: {
    fontSize: 11,
    marginTop: 4,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 12,
  },
  requestButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 6,
  },
  acceptButton: {
    backgroundColor: '#4CAF50',
  },
  rejectButton: {
    backgroundColor: '#F44336',
  },
  requestButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  adminActionsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  toggleButton: {
    flex: 1,
  },
  deleteButton: {
    backgroundColor: '#F44336',
    flex: 1,
  },
  deleteModal: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  deleteModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  deleteModalText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  deleteModalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    width: '100%',
  },
  deleteModalButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelDeleteButton: {
    borderWidth: 1,
  },
  confirmDeleteButton: {
    backgroundColor: '#F44336',
  },
  deleteModalButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  // Tab navigation styles
  tabNavigation: {
    flexDirection: 'row',
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 4,
    marginTop: 12,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeTabButton: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  // Device registration styles
  deviceInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  deviceInfo: {
    backgroundColor: '#f8f9fa',
    padding: 8,
    borderRadius: 6,
    marginTop: 8,
    marginBottom: 8,
  },
  deviceInfoText: {
    fontSize: 12,
    marginBottom: 2,
  },
  // Empty state styles
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubText: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
    opacity: 0.7,
  },
});

export default AdminScreen;
