import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');

const SplashScreen = ({ onFinish }) => {
  const fadeAnim = new Animated.Value(0);
  const scaleAnim = new Animated.Value(0.8);
  const rotateAnim = new Animated.Value(0);

  useEffect(() => {
    // Start animations
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 2000,
        useNativeDriver: true,
      })
    ]).start();

    // Auto finish after 3 seconds
    const timer = setTimeout(() => {
      onFinish();
    }, 3000);

    return () => clearTimeout(timer);
  }, []);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  return (
    <LinearGradient
      colors={['#667eea', '#764ba2']}
      style={styles.container}
    >
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }]
          }
        ]}
      >
        {/* App Icon */}
        <Animated.View
          style={[
            styles.iconContainer,
            { transform: [{ scale: scaleAnim }] }
          ]}
        >
          <View style={styles.logoContainer}>
            {/* Green rounded square background */}
            <View style={styles.logoBackground}>
              {/* Person silhouette */}
              <View style={styles.personSilhouette}>
                <View style={styles.personHead} />
                <View style={styles.personBody} />
              </View>
              {/* Check mark */}
              <View style={styles.checkMark}>
                <View style={styles.checkMarkLine1} />
                <View style={styles.checkMarkLine2} />
              </View>
            </View>
          </View>
        </Animated.View>

        {/* App Name */}
        <Text style={styles.appName}>MarkMe</Text>
        <Text style={styles.tagline}>Smart Attendance Tracking</Text>
        
        {/* Loading Indicator */}
        <View style={styles.loadingContainer}>
          <View style={styles.loadingDot} />
          <View style={styles.loadingDot} />
          <View style={styles.loadingDot} />
        </View>
      </Animated.View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 120,
    height: 120,
    marginBottom: 30,
  },
  logoContainer: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBackground: {
    width: 100,
    height: 100,
    borderRadius: 20,
    backgroundColor: '#4CAF50', // Green color from your logo
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  personSilhouette: {
    position: 'absolute',
    left: 20,
    alignItems: 'center',
  },
  personHead: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#fff',
    marginBottom: 2,
  },
  personBody: {
    width: 20,
    height: 24,
    backgroundColor: '#fff',
    borderRadius: 10,
  },
  checkMark: {
    position: 'absolute',
    right: 20,
    top: 30,
    width: 30,
    height: 20,
  },
  checkMarkLine1: {
    position: 'absolute',
    width: 3,
    height: 12,
    backgroundColor: '#fff',
    left: 8,
    top: 8,
    transform: [{ rotate: '45deg' }],
  },
  checkMarkLine2: {
    position: 'absolute',
    width: 3,
    height: 20,
    backgroundColor: '#fff',
    left: 12,
    top: 0,
    transform: [{ rotate: '-45deg' }],
  },
  appName: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
    letterSpacing: 2,
  },
  tagline: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 40,
    letterSpacing: 1,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loadingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    marginHorizontal: 4,
  },
});

export default SplashScreen;
