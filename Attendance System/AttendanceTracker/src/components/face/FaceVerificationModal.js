import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
  Platform,
  Linking,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import faceVerificationService from '../../services/faceVerificationService';
import authService from '../../services/authService';

const { width, height } = Dimensions.get('window');

const FaceVerificationModal = ({ 
  visible, 
  onClose, 
  onVerified, 
  onFailed,
  officeName = 'your workplace',
  mode = 'verify' // 'verify' or 'register'
}) => {
  const [facing, setFacing] = useState('front');
  const [permission, requestPermission] = useCameraPermissions();
  const [capturing, setCapturing] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);
  const [cameraReady, setCameraReady] = useState(false);
  const cameraRef = useRef(null);

  useEffect(() => {
    if (visible) {
      loadUser();
      checkPermissions();
    }
  }, [visible]);

  const loadUser = async () => {
    try {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
    } catch (error) {
      console.error('Error loading user:', error);
    }
  };

  const checkPermissions = async () => {
    try {
      if (!permission) {
        console.log('Requesting camera permission...');
        const result = await requestPermission();
        if (!result.granted) {
          setError('Camera permission is required for face verification');
          // Show alert with options to go to settings
          Alert.alert(
            'Camera Permission Required',
            'Please enable camera access in your device settings to use face verification. This is required for security and attendance tracking.',
            [
              {
                text: 'Cancel',
                style: 'cancel',
                onPress: () => onClose(),
              },
              {
                text: 'Open Settings',
                onPress: () => {
                  // In a real app, you would open device settings
                  if (Platform.OS === 'ios') {
                    Linking.openURL('app-settings:');
                  } else {
                    Linking.openURL('app-settings:');
                  }
                },
              },
            ]
          );
          return false;
        }
      } else if (!permission.granted) {
        console.log('Camera permission not granted, requesting...');
        const result = await requestPermission();
        if (!result.granted) {
          setError('Camera permission is required for face verification');
          // Show alert with options to go to settings
          Alert.alert(
            'Camera Permission Required',
            'Please enable camera access in your device settings to use face verification. This is required for security and attendance tracking.',
            [
              {
                text: 'Cancel',
                style: 'cancel',
                onPress: () => onClose(),
              },
              {
                text: 'Open Settings',
                onPress: () => {
                  // In a real app, you would open device settings
                  if (Platform.OS === 'ios') {
                    Linking.openURL('app-settings:');
                  } else {
                    Linking.openURL('app-settings:');
                  }
                },
              },
            ]
          );
          return false;
        }
      }
      console.log('Camera permission granted');
      return true;
    } catch (error) {
      console.error('Error checking camera permissions:', error);
      setError('Failed to check camera permissions. Please try again.');
      return false;
    }
  };

  const toggleCameraFacing = () => {
    setFacing(current => (current === 'back' ? 'front' : 'back'));
  };

  const capturePhoto = async () => {
    if (!cameraRef.current || capturing || processing || !cameraReady) return;

    try {
      setCapturing(true);
      setError(null);

      // Check if camera is ready
      if (!cameraRef.current) {
        throw new Error('Camera not initialized');
      }

      // Take picture with better error handling
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: false,
        skipProcessing: false,
        onPictureReady: () => {
          console.log('Camera picture ready');
        }
      });

      if (!photo) {
        throw new Error('No photo captured');
      }

      if (!photo.uri) {
        throw new Error('Photo URI missing');
      }

      console.log('Photo captured successfully:', photo.uri);
      
      // Process the photo
      await processPhoto(photo.uri);
    } catch (error) {
      console.error('Error capturing photo:', error);
      
      // Handle specific camera errors
      let errorMessage = 'Failed to capture photo. Please try again.';
      
      if (error.message.includes('Camera not available')) {
        errorMessage = 'Camera is not available. Please check if another app is using the camera.';
      } else if (error.message.includes('Permission')) {
        errorMessage = 'Camera permission denied. Please grant camera permission and try again.';
      } else if (error.message.includes('Camera not initialized')) {
        errorMessage = 'Camera is still initializing. Please wait a moment and try again.';
      } else if (error.message.includes('No photo captured')) {
        errorMessage = 'Failed to capture photo. Please ensure good lighting and try again.';
      } else if (error.message.includes('Photo URI missing')) {
        errorMessage = 'Photo capture failed. Please try again.';
      }
      
      setError(errorMessage);
      setCapturing(false);
    }
  };

  const pickImageFromGallery = async () => {
    try {
      setError(null);
      
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images',
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await processPhoto(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      setError('Failed to pick image. Please try again.');
    }
  };

  const processPhoto = async (imageUri) => {
    if (!user) {
      setError('User not found');
      setCapturing(false);
      return;
    }

    try {
      setProcessing(true);
      setCapturing(false);

      if (mode === 'register') {
        // Register face
        const result = await faceVerificationService.registerFace(imageUri, user.id);
        
        if (result.success) {
          Alert.alert(
            'Face Registered',
            'Your face has been successfully registered for attendance verification.',
            [
              {
                text: 'OK',
                onPress: () => {
                  setProcessing(false);
                  onVerified && onVerified();
                  onClose();
                }
              }
            ]
          );
        } else {
          throw new Error('Failed to register face');
        }
      } else {
        // Verify face
        const result = await faceVerificationService.verifyFace(imageUri, user.id);
        
        if (result.success || result.verified) {
          Alert.alert(
            'Face Verified',
            `Face verification successful!${result.similarity ? ` Similarity: ${(result.similarity * 100).toFixed(1)}%` : ''}`,
            [
              {
                text: 'Continue',
                onPress: () => {
                  setProcessing(false);
                  onVerified && onVerified(result);
                  onClose();
                }
              }
            ]
          );
        } else {
          setError(result.reason || 'Face verification failed');
          setProcessing(false);
          
          Alert.alert(
            'Verification Failed',
            result.reason || 'Face verification failed. Please try again.',
            [
              {
                text: 'Retry',
                onPress: () => setError(null)
              },
              {
                text: 'Cancel',
                style: 'cancel',
                onPress: () => {
                  onFailed && onFailed(result);
                  onClose();
                }
              }
            ]
          );
        }
      }
    } catch (error) {
      console.error('Error processing photo:', error);
      setError(error.message || 'Failed to process photo');
      setProcessing(false);
      
      Alert.alert(
        'Error',
        error.message || 'An error occurred during face verification.',
        [
          {
            text: 'Retry',
            onPress: () => setError(null)
          },
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => {
              onFailed && onFailed({ verified: false, reason: error.message });
              onClose();
            }
          }
        ]
      );
    }
  };

  const handleClose = () => {
    if (processing) {
      Alert.alert(
        'Processing',
        'Face verification is in progress. Are you sure you want to cancel?',
        [
          { text: 'Continue Processing', style: 'cancel' },
          {
            text: 'Cancel',
            style: 'destructive',
            onPress: () => {
              setProcessing(false);
              setCapturing(false);
              setError(null);
              onClose();
            }
          }
        ]
      );
    } else {
      setError(null);
      onClose();
    }
  };

  if (!visible) return null;

  if (!permission) {
    return (
      <Modal visible={visible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.loadingText}>Requesting camera permission...</Text>
          </View>
        </View>
      </Modal>
    );
  }

  if (!permission.granted) {
    return (
      <Modal visible={visible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Ionicons name="camera-outline" size={64} color="#FF5722" />
            <Text style={styles.title}>Camera Permission Required</Text>
            <Text style={styles.message}>
              Face verification requires camera access. Please grant camera permission to continue.
            </Text>
            <TouchableOpacity style={styles.button} onPress={requestPermission}>
              <Text style={styles.buttonText}>Grant Permission</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelButton} onPress={handleClose}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <Ionicons 
                name={mode === 'register' ? 'person-add' : 'person-circle-outline'} 
                size={24} 
                color="#667eea" 
              />
              <Text style={styles.headerTitle}>
                {mode === 'register' ? 'Register Face' : 'Face Verification'}
              </Text>
            </View>
            {!processing && (
              <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            )}
          </View>

          {/* Instructions */}
          <View style={styles.instructionsContainer}>
            <Text style={styles.instructionsTitle}>
              {mode === 'register' 
                ? 'Register Your Face' 
                : `You have reached ${officeName}. Please verify your face to confirm attendance.`}
            </Text>
            <Text style={styles.instructionsText}>
              {mode === 'register'
                ? 'Position your face in the frame and ensure good lighting. Tap the capture button when ready.'
                : 'Position your face clearly in the frame. Ensure good lighting and look directly at the camera.'}
            </Text>
          </View>

          {/* Camera View */}
          {!processing ? (
            <View style={styles.cameraContainer}>
              <View style={styles.cameraWrapper}>
                <CameraView
                  ref={cameraRef}
                  style={styles.camera}
                  facing={facing}
                  mode="picture"
                  onCameraReady={() => {
                    console.log('Camera is ready');
                    setCameraReady(true);
                  }}
                  onMountError={(error) => {
                    console.error('Camera mount error:', error);
                    setError('Failed to initialize camera. Please restart the app.');
                  }}
                />

                {/* Face Guide Overlay */}
                <View pointerEvents="none" style={styles.overlay}>
                  <View style={styles.faceGuide} />
                  <View style={styles.guideTextContainer}>
                    <Text style={styles.guideText}>
                      {mode === 'register' ? 'Position face here' : 'Look at camera'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Camera Controls */}
              <View style={styles.cameraControls}>
                <TouchableOpacity
                  style={styles.flipButton}
                  onPress={toggleCameraFacing}
                  disabled={capturing}
                >
                  <Ionicons name="camera-reverse" size={24} color="#fff" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.captureButton, (capturing || !cameraReady) && styles.captureButtonDisabled]}
                  onPress={capturePhoto}
                  disabled={capturing || !cameraReady}
                >
                  {capturing ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <View style={styles.captureButtonInner} />
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.galleryButton}
                  onPress={pickImageFromGallery}
                  disabled={capturing}
                >
                  <Ionicons name="images" size={24} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.processingContainer}>
              <ActivityIndicator size="large" color="#667eea" />
              <Text style={styles.processingText}>
                {mode === 'register' ? 'Registering face...' : 'Verifying face...'}
              </Text>
              <Text style={styles.processingSubtext}>
                Please wait while we process your image
              </Text>
            </View>
          )}

          {/* Error Message */}
          {error && !processing && (
            <View style={styles.errorContainer}>
              <Ionicons name="alert-circle" size={20} color="#FF5722" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Tips */}
          {!processing && (
            <View style={styles.tipsContainer}>
              <Text style={styles.tipsTitle}>Tips for best results:</Text>
              <Text style={styles.tipsText}>• Ensure good lighting</Text>
              <Text style={styles.tipsText}>• Remove sunglasses or masks</Text>
              <Text style={styles.tipsText}>• Look directly at the camera</Text>
              <Text style={styles.tipsText}>• Keep face centered in frame</Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: width * 0.95,
    maxHeight: height * 0.9,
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
  instructionsContainer: {
    padding: 20,
    backgroundColor: '#f8f9ff',
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  instructionsText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
  cameraContainer: {
    width: '100%',
    height: width * 0.95, // Square aspect ratio
    backgroundColor: '#000',
  },
  cameraWrapper: {
    flex: 1,
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  faceGuide: {
    width: width * 0.6,
    height: width * 0.6,
    borderRadius: width * 0.3,
    borderWidth: 3,
    borderColor: '#4CAF50',
    borderStyle: 'dashed',
  },
  guideTextContainer: {
    marginTop: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  guideText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  cameraControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingVertical: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  flipButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#667eea',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 5,
    borderColor: '#fff',
  },
  captureButtonDisabled: {
    opacity: 0.5,
  },
  captureButtonInner: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#fff',
  },
  galleryButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  processingContainer: {
    width: '100%',
    height: width * 0.95,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  processingText: {
    marginTop: 20,
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  processingSubtext: {
    marginTop: 8,
    fontSize: 14,
    color: '#666',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    margin: 20,
    backgroundColor: '#ffebee',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#FF5722',
  },
  errorText: {
    marginLeft: 10,
    flex: 1,
    fontSize: 14,
    color: '#FF5722',
  },
  tipsContainer: {
    padding: 20,
    backgroundColor: '#f8f9ff',
  },
  tipsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  tipsText: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  button: {
    backgroundColor: '#667eea',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginTop: 20,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  cancelButton: {
    marginTop: 10,
    paddingVertical: 12,
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginTop: 20,
    marginBottom: 10,
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
    paddingHorizontal: 20,
    lineHeight: 20,
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
});

export default FaceVerificationModal;

