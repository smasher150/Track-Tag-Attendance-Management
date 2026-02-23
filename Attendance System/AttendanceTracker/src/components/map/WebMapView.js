import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Platform, Text, TouchableOpacity, Linking } from 'react-native';

// For web, we need to access the DOM directly
const isWeb = Platform.OS === 'web';

/**
 * Web-compatible MapView component
 * Uses Google Maps iframe for web platform
 */
const WebMapView = ({
  region,
  style,
  markers = [],
  onRegionChangeComplete,
  children,
  mapType = 'roadmap',
  ...props
}) => {
  const iframeRef = useRef(null);

  if (Platform.OS !== 'web') {
    return null;
  }

  const { latitude, longitude, latitudeDelta, longitudeDelta } = region || {
    latitude: 12.970500,
    longitude: 80.042806,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  };

  // Calculate zoom level
  const zoom = Math.round(Math.log(360 / latitudeDelta) / Math.LN2);
  
  // Create Google Maps embed URL
  const mapUrl = `https://www.google.com/maps/embed/v1/view?key=AIzaSyC4R6AN7SmujjPUIGKdyao2Kqitzr1kiRg&center=${latitude},${longitude}&zoom=${zoom}&maptype=${mapType}`;

  // Open in Google Maps
  const openInGoogleMaps = () => {
    const url = `https://www.google.com/maps/@${latitude},${longitude},${zoom}z`;
    if (typeof window !== 'undefined') {
      window.open(url, '_blank');
    }
  };

  // For web, show a placeholder with link to Google Maps
  // Using iframe directly in React Native Web can be problematic
  if (isWeb && typeof window !== 'undefined') {
    return (
      <View style={[styles.container, style]}>
        <View style={styles.webMapContainer}>
          <View style={styles.webMapContent}>
            <Text style={styles.webMapTitle}>📍 Map View</Text>
            <Text style={styles.webMapSubtitle}>
              Location: {latitude.toFixed(6)}, {longitude.toFixed(6)}
            </Text>
            <Text style={styles.webMapNote}>
              For full map features, please use the mobile app.{'\n'}
              You can view this location in Google Maps:
            </Text>
            <TouchableOpacity
              style={styles.openButton}
              onPress={openInGoogleMaps}
            >
              <Text style={styles.openButtonText}>Open in Google Maps</Text>
            </TouchableOpacity>
          </View>
        </View>
        {children}
      </View>
    );
  }

  // Fallback for non-web or SSR
  return (
    <View style={[styles.container, style]}>
      <View style={styles.placeholder}>
        <Text style={styles.placeholderText}>Map View</Text>
        <Text style={styles.placeholderSubtext}>
          {latitude.toFixed(6)}, {longitude.toFixed(6)}
        </Text>
        <TouchableOpacity
          style={styles.openButton}
          onPress={openInGoogleMaps}
        >
          <Text style={styles.openButtonText}>Open in Google Maps</Text>
        </TouchableOpacity>
      </View>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  webMapContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
  },
  webMapContent: {
    alignItems: 'center',
    padding: 20,
    maxWidth: 400,
  },
  webMapTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
    marginBottom: 12,
  },
  webMapSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 16,
    textAlign: 'center',
  },
  webMapNote: {
    fontSize: 14,
    color: '#666',
    marginBottom: 24,
    textAlign: 'center',
    lineHeight: 20,
  },
  placeholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
  },
  placeholderText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  placeholderSubtext: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
  },
  openButton: {
    backgroundColor: '#667eea',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  openButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

// Web-compatible Marker component (renders as overlay)
export const Marker = ({ coordinate, title, description, children, ...props }) => {
  if (Platform.OS !== 'web') return null;
  
  return (
    <View
      style={{
        position: 'absolute',
        // Position calculation would need map bounds
        zIndex: 1000,
      }}
      {...props}
    >
      {children}
    </View>
  );
};

// Web-compatible Circle component (not rendered on web)
export const Circle = ({ center, radius, strokeColor, fillColor, strokeWidth, ...props }) => {
  if (Platform.OS !== 'web') return null;
  return null; // Circles not supported in iframe
};

// Web-compatible Polyline component (not rendered on web)
export const Polyline = ({ coordinates, strokeColor, strokeWidth, ...props }) => {
  if (Platform.OS !== 'web') return null;
  return null; // Polylines not supported in iframe
};

export const PROVIDER_GOOGLE = 'google';

export default WebMapView;

