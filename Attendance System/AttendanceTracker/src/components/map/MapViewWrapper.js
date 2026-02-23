import React from 'react';
import { Platform } from 'react-native';

/**
 * Platform-specific MapView wrapper
 * Uses react-native-maps for native, WebMapComponents for web
 */

// Dynamic imports based on platform
let MapView, Marker, Circle, Polyline, PROVIDER_GOOGLE;

if (Platform.OS === 'web') {
  // Web components - no react-native-maps import
  MapView = ({ children, style, ...props }) => (
    React.createElement('div', {
      style: {
        ...style,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#f0f0f0',
        padding: '20px',
        minHeight: '200px'
      },
      ...props
    }, [
      React.createElement('div', {
        style: {
          fontSize: '16px',
          color: '#666',
          textAlign: 'center',
          marginBottom: '8px'
        }
      }, '📍 Map View'),
      React.createElement('div', {
        style: {
          fontSize: '12px',
          color: '#999',
          textAlign: 'center'
        }
      }, 'Location tracking is available on mobile devices'),
      children
    ])
  );
  Marker = ({ children }) => children || null;
  Circle = () => null;
  Polyline = () => null;
  PROVIDER_GOOGLE = 'google';
} else {
  // Native components - safely import react-native-maps
  try {
    const reactNativeMaps = require('react-native-maps');
    MapView = reactNativeMaps.default;
    Marker = reactNativeMaps.Marker;
    Circle = reactNativeMaps.Circle;
    Polyline = reactNativeMaps.Polyline;
    PROVIDER_GOOGLE = reactNativeMaps.PROVIDER_GOOGLE;
  } catch (error) {
    console.error('Failed to load react-native-maps:', error);
    // Fallback components
    const { View, Text } = require('react-native');
    MapView = ({ children, style, ...props }) => {
      const childrenArray = React.Children.toArray(children);
      return (
        React.createElement(View, {
          style: [style, { justifyContent: 'center', alignItems: 'center' }],
          ...props
        }, [
          React.createElement(Text, { key: 'fallback-text' }, 'Map not available'),
          ...childrenArray
        ])
      );
    };
    Marker = ({ children }) => children || null;
    Circle = () => null;
    Polyline = () => null;
    PROVIDER_GOOGLE = 'google';
  }
}

export { MapView, Marker, Circle, Polyline, PROVIDER_GOOGLE };
export default MapView;