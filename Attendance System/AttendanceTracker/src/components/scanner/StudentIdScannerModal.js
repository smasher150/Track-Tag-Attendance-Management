import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  Dimensions,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import scannerProfileService from '../../services/scannerProfileService';
import authService from '../../services/authService';
import attendanceService from '../../services/attendanceService';
import locationService from '../../services/locationService';
import FaceVerificationModal from '../face/FaceVerificationModal';

const { width, height } = Dimensions.get('window');

const StudentIdScannerModal = ({ 
  visible, 
  onClose, 
  onSuccess,
  profileId = 'default-student-scanner',
  officeName = 'your workplace'
}) => {
  const [currentStep, setCurrentStep] = useState('idle'); // 'idle', 'face-verification', 'id-scan', 'processing', 'success', 'error'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [studentId, setStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [faceVerificationResult, setFaceVerificationResult] = useState(null);
  const [scannerProfile, setScannerProfile] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [showFaceVerification, setShowFaceVerification] = useState(false);
  const [progress, setProgress] = useState(0);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    if (visible) {
      initializeScanner();
    }
  }, [visible]);

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      fadeAnim.setValue(0);
      slideAnim.setValue(50);
    }
  }, [visible, fadeAnim, slideAnim]);

  const initializeScanner = async () => {
    try {
      setLoading(true);
      setError(null);
      setCurrentStep('idle');
      setStudentId('');
      setStudentName('');
      setFaceVerificationResult(null);
      setProgress(0);

      // Load scanner profile
      const profile = scannerProfileService.getScannerProfileById(profileId);
      if (!profile) {
        throw new Error('Scanner profile not found');
      }
      setScannerProfile(profile);

      // Get current location
      const location = await locationService.getCurrentLocation();
      if (!location) {
        throw new Error('Unable to get current location');
      }
      setCurrentLocation(location);

      // Check if within geofence
      const office = locationService.checkGeofence(location.latitude, location.longitude);
      if (!office && profile.config.requireLocationValidation) {
        throw new Error('You must be within the designated office or college location to use this scanner');
      }

      setLoading(false);
    } catch (error) {
      console.error('Error initializing scanner:', error);
      setError(error.message);
      setLoading(false);
      setCurrentStep('error');
    }
  };

  const startFaceVerification = () => {
    if (scannerProfile?.config.requireFaceRecognition) {
      setShowFaceVerification(true);
      setCurrentStep('face-verification');
      setProgress(25);
    } else {
      // Skip face verification if not required
      proceedToIdScan();
    }
  };

  const handleFaceVerified = (result) => {
    setFaceVerificationResult(result);
    setShowFaceVerification(false);
    setProgress(50);
    proceedToIdScan();
  };

  const handleFaceVerificationFailed = (result) => {
    setShowFaceVerification(false);
    setError('Face verification failed. Please try again.');
    setCurrentStep('error');
  };

  const proceedToIdScan = () => {
    setCurrentStep('id-scan');
    setProgress(75);
  };

  const handleStudentIdChange = (text) => {
    setStudentId(text);
    if (error) setError(null);
  };

  const handleStudentNameChange = (text) => {
    setStudentName(text);
    if (error) setError(null);
  };

  const processStudentScan = async () => {
    if (!studentId.trim()) {
      setError('Please enter student ID');
      return;
    }

    if (!studentName.trim()) {
      setError('Please enter student name');
      return;
    }

    try {
      setCurrentStep('processing');
      setProgress(90);
      setLoading(true);

      const user = await authService.getCurrentUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Prepare student data
      const studentData = {
        studentId: studentId.trim(),
        studentName: studentName.trim(),
        faceVerified: !!faceVerificationResult,
        faceSimilarity: faceVerificationResult?.similarity || null
      };

      // Process the scan
      const result = await scannerProfileService.processStudentScan(
        profileId,
        studentData,
        currentLocation
      );

      setProgress(100);
      setCurrentStep('success');
      
      // Show success message
      setTimeout(() => {
        Alert.alert(
          'Scan Successful',
          result.message,
          [
            {
              text: 'OK',
              onPress: () => {
                onSuccess && onSuccess(result);
                handleClose();
              }
            }
          ]
        );
      }, 1000);

    } catch (error) {
      console.error('Error processing student scan:', error);
      setError(error.message);
      setCurrentStep('error');
      setLoading(false);
    }
  };

  const resetScanner = () => {
    setCurrentStep('idle');
    setError(null);
    setStudentId('');
    setStudentName('');
    setFaceVerificationResult(null);
    setProgress(0);
  };

  const handleClose = () => {
    if (currentStep === 'processing') {
      Alert.alert(
        'Processing',
        'Student scan is in progress. Are you sure you want to cancel?',
        [
          { text: 'Continue', style: 'cancel' },
          {
            text: 'Cancel',
            style: 'destructive',
            onPress: () => {
              onClose();
              resetScanner();
            }
          }
        ]
      );
    } else {
      onClose();
      resetScanner();
    }
  };

  const renderStepIndicator = () => {
    const steps = [
      { key: 'face', label: 'Face Verification', completed: faceVerificationResult || !scannerProfile?.config.requireFaceRecognition },
      { key: 'id', label: 'ID Scan', completed: currentStep === 'success' || currentStep === 'processing' },
      { key: 'attendance', label: 'Mark Present', completed: currentStep === 'success' }
    ];

    return (
      <View style={styles.stepIndicator}>
        {steps.map((step, index) => (
          <View key={step.key} style={styles.stepItem}>
            <View style={[
              styles.stepCircle,
              step.completed && styles.stepCircleCompleted,
              currentStep === step.key.toLowerCase().replace(' ', '-') && styles.stepCircleActive
            ]}>
              <Ionicons 
                name={step.completed ? 'checkmark' : index + 1} 
                size={16} 
                color={step.completed ? '#fff' : '#667eea'} 
              />
            </View>
            <Text style={[
              styles.stepLabel,
              step.completed && styles.stepLabelCompleted
            ]}>
              {step.label}
            </Text>
            {index < steps.length - 1 && (
              <View style={[
                styles.stepLine,
                step.completed && styles.stepLineCompleted
              ]} />
            )}
          </View>
        ))}
      </View>
    );
  };

  const renderProgressBar = () => (
    <View style={styles.progressContainer}>
      <View style={styles.progressBar}>
        <Animated.View 
          style={[
            styles.progressFill,
            { width: `${progress}%` }
          ]} 
        />
      </View>
      <Text style={styles.progressText}>{Math.round(progress)}%</Text>
    </View>
  );

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.modalOverlay}>
        <Animated.View 
          style={[
            styles.modalContent,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <Ionicons name="card-outline" size={24} color="#667eea" />
              <Text style={styles.headerTitle}>Student ID Scanner</Text>
            </View>
            {!loading && (
              <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            )}
          </View>

          {/* Step Indicator */}
          {currentStep !== 'idle' && currentStep !== 'error' && renderStepIndicator()}

          {/* Progress Bar */}
          {currentStep !== 'idle' && currentStep !== 'error' && renderProgressBar()}

          {/* Content */}
          <View style={styles.content}>
            {currentStep === 'idle' && (
              <View style={styles.idleContainer}>
                <Ionicons name="card" size={64} color="#667eea" />
                <Text style={styles.title}>Student ID Scanner</Text>
                <Text style={styles.description}>
                  This scanner will verify your face and scan your student ID to automatically mark your attendance as present.
                </Text>
                
                {scannerProfile && (
                  <View style={styles.profileInfo}>
                    <Text style={styles.profileName}>{scannerProfile.name}</Text>
                    <Text style={styles.profileDescription}>{scannerProfile.description}</Text>
                  </View>
                )}

                <TouchableOpacity style={styles.startButton} onPress={startFaceVerification}>
                  <Ionicons name="play-circle" size={20} color="#fff" />
                  <Text style={styles.startButtonText}>Start Scanning</Text>
                </TouchableOpacity>
              </View>
            )}

            {currentStep === 'id-scan' && (
              <View style={styles.idScanContainer}>
                <Ionicons name="card-outline" size={48} color="#667eea" />
                <Text style={styles.title}>Enter Student Information</Text>
                <Text style={styles.description}>
                  Please enter your student ID and name to complete the scanning process.
                </Text>

                <View style={styles.inputContainer}>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="id-card" size={20} color="#667eea" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Student ID"
                      value={studentId}
                      onChangeText={handleStudentIdChange}
                      editable={!loading}
                      autoCapitalize="characters"
                    />
                  </View>

                  <View style={styles.inputWrapper}>
                    <Ionicons name="person" size={20} color="#667eea" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Student Name"
                      value={studentName}
                      onChangeText={handleStudentNameChange}
                      editable={!loading}
                    />
                  </View>
                </View>

                <TouchableOpacity 
                  style={[styles.scanButton, loading && styles.scanButtonDisabled]} 
                  onPress={processStudentScan}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={20} color="#fff" />
                      <Text style={styles.scanButtonText}>Complete Scan & Mark Present</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {currentStep === 'processing' && (
              <View style={styles.processingContainer}>
                <ActivityIndicator size="large" color="#667eea" />
                <Text style={styles.processingText}>Processing Student Scan...</Text>
                <Text style={styles.processingSubtext}>
                  Validating information and marking attendance
                </Text>
              </View>
            )}

            {currentStep === 'success' && (
              <View style={styles.successContainer}>
                <Ionicons name="checkmark-circle" size={64} color="#4CAF50" />
                <Text style={styles.successTitle}>Scan Successful!</Text>
                <Text style={styles.successMessage}>
                  Your student ID has been scanned and attendance has been marked as present.
                </Text>
              </View>
            )}

            {currentStep === 'error' && (
              <View style={styles.errorContainer}>
                <Ionicons name="alert-circle" size={64} color="#FF5722" />
                <Text style={styles.errorTitle}>Scan Failed</Text>
                <Text style={styles.errorMessage}>{error}</Text>
                <TouchableOpacity style={styles.retryButton} onPress={resetScanner}>
                  <Ionicons name="refresh" size={20} color="#fff" />
                  <Text style={styles.retryButtonText}>Try Again</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </Animated.View>
      </View>

      {/* Face Verification Modal */}
      <FaceVerificationModal
        visible={showFaceVerification}
        onClose={() => setShowFaceVerification(false)}
        onVerified={handleFaceVerified}
        onFailed={handleFaceVerificationFailed}
        officeName={officeName}
        mode="verify"
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: width * 0.9,
    maxHeight: height * 0.85,
    backgroundColor: '#fff',
    borderRadius: 20,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginLeft: 10,
  },
  closeButton: {
    padding: 4,
  },
  stepIndicator: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 20,
    backgroundColor: '#f8f9ff',
  },
  stepItem: {
    alignItems: 'center',
    flex: 1,
  },
  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  stepCircleCompleted: {
    backgroundColor: '#4CAF50',
  },
  stepCircleActive: {
    backgroundColor: '#667eea',
  },
  stepLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  stepLabelCompleted: {
    color: '#4CAF50',
    fontWeight: '500',
  },
  stepLine: {
    position: 'absolute',
    top: 16,
    left: '50%',
    width: '100%',
    height: 2,
    backgroundColor: '#e0e0e0',
    zIndex: -1,
  },
  stepLineCompleted: {
    backgroundColor: '#4CAF50',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#f8f9ff',
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: '#e0e0e0',
    borderRadius: 2,
    marginRight: 10,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4CAF50',
    borderRadius: 2,
  },
  progressText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  idleContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#333',
    marginTop: 20,
    marginBottom: 10,
    textAlign: 'center',
  },
  description: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 30,
  },
  profileInfo: {
    backgroundColor: '#f8f9ff',
    padding: 15,
    borderRadius: 10,
    marginBottom: 30,
    width: '100%',
  },
  profileName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  profileDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#667eea',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 10,
  },
  startButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
  },
  idScanContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  inputContainer: {
    width: '100%',
    marginBottom: 30,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    marginBottom: 15,
    paddingHorizontal: 15,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 15,
    fontSize: 16,
    color: '#333',
  },
  scanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 10,
  },
  scanButtonDisabled: {
    opacity: 0.5,
  },
  scanButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
  },
  processingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  processingText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginTop: 20,
    marginBottom: 10,
  },
  processingSubtext: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  successContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#4CAF50',
    marginTop: 20,
    marginBottom: 10,
  },
  successMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
  },
  errorContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#FF5722',
    marginTop: 20,
    marginBottom: 10,
  },
  errorMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 30,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF5722',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 10,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
  },
});

export default StudentIdScannerModal;
