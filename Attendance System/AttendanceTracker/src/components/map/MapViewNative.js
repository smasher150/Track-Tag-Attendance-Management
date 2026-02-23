import React from 'react';
import { View, Text } from 'react-native';

// Native-only map components - safely import react-native-maps
let MapView, Marker, Circle, Polyline, PROVIDER_GOOGLE;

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

export { MapView, Marker, Circle, Polyline, PROVIDER_GOOGLE };
export default MapView;
