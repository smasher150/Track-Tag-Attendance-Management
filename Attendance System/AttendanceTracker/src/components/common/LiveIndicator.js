import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import realtimeService from '../../services/realtimeService';

const LiveIndicator = ({ 
  onToggle, 
  showStatus = true, 
  showControls = true,
  style = null 
}) => {
  const [isLive, setIsLive] = useState(false);
  const [connectionQuality, setConnectionQuality] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [pulseAnimation] = useState(new Animated.Value(1));

  useEffect(() => {
    // Subscribe to real-time service events
    const unsubscribeRealtime = realtimeService.subscribe('live-indicator', (data) => {
      setLastUpdate(data.timestamp);
    });

    // Store listener functions for cleanup
    const statusListener = () => setIsLive(true);
    const disabledListener = () => setIsLive(false);
    const updateListener = () => updateConnectionQuality();

    // Subscribe to events
    realtimeService.on('realtime-enabled', statusListener);
    realtimeService.on('realtime-disabled', disabledListener);
    realtimeService.on('update', updateListener);

    // Initial status
    const status = realtimeService.getStatus();
    setIsLive(status.isEnabled);
    updateConnectionQuality();

    // Start pulse animation when live
    if (isLive) {
      startPulseAnimation();
    }

    return () => {
      unsubscribeRealtime();
      realtimeService.off('realtime-enabled', statusListener);
      realtimeService.off('realtime-disabled', disabledListener);
      realtimeService.off('update', updateListener);
    };
  }, []);

  useEffect(() => {
    if (isLive) {
      startPulseAnimation();
    } else {
      pulseAnimation.setValue(1);
    }
  }, [isLive]);

  const startPulseAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnimation, {
          toValue: 1.2,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnimation, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  const updateConnectionQuality = () => {
    const quality = realtimeService.getConnectionQuality();
    setConnectionQuality(quality);
  };

  const handleToggle = () => {
    if (isLive) {
      realtimeService.disableRealtime();
    } else {
      realtimeService.enableRealtime();
    }
    
    if (onToggle) {
      onToggle(!isLive);
    }
  };

  const formatLastUpdate = () => {
    if (!lastUpdate) return 'Never';
    
    const now = new Date();
    const diff = now - lastUpdate;
    const seconds = Math.floor(diff / 1000);
    
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    return `${Math.floor(seconds / 3600)}h ago`;
  };

  const getStatusColor = () => {
    if (!connectionQuality) return '#9E9E9E';
    return connectionQuality.color;
  };

  const getStatusText = () => {
    if (!connectionQuality) return 'Unknown';
    return connectionQuality.description;
  };

  return (
    <View style={[styles.container, style]}>
      <View style={styles.indicatorContainer}>
        {/* Live Status */}
        <View style={styles.liveStatus}>
          <Animated.View 
            style={[
              styles.liveDot,
              { 
                backgroundColor: isLive ? '#4CAF50' : '#9E9E9E',
                transform: [{ scale: isLive ? pulseAnimation : 1 }]
              }
            ]} 
          />
          <Text style={[styles.liveText, { color: isLive ? '#4CAF50' : '#666' }]}>
            {isLive ? 'LIVE' : 'OFFLINE'}
          </Text>
        </View>

        {/* Connection Quality */}
        {showStatus && connectionQuality && (
          <View style={styles.statusContainer}>
            <View style={[styles.qualityDot, { backgroundColor: getStatusColor() }]} />
            <Text style={[styles.statusText, { color: getStatusColor() }]}>
              {getStatusText()}
            </Text>
            <Text style={styles.lastUpdateText}>
              Updated {formatLastUpdate()}
            </Text>
          </View>
        )}

        {/* Controls */}
        {showControls && (
          <TouchableOpacity
            style={[
              styles.toggleButton,
              { backgroundColor: isLive ? '#4CAF50' : '#667eea' }
            ]}
            onPress={handleToggle}
          >
            <Ionicons 
              name={isLive ? 'pause' : 'play'} 
              size={16} 
              color="#fff" 
            />
            <Text style={styles.toggleButtonText}>
              {isLive ? 'Pause' : 'Start'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 12,
    backgroundColor: '#fff',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  indicatorContainer: {
    alignItems: 'center',
  },
  liveStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  liveText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
  },
  statusContainer: {
    alignItems: 'center',
    marginBottom: 8,
  },
  qualityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginBottom: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '500',
    marginBottom: 2,
  },
  lastUpdateText: {
    fontSize: 10,
    color: '#666',
  },
  toggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  toggleButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
});

export default LiveIndicator;
