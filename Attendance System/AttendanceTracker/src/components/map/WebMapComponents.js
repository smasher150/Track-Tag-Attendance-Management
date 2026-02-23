// Web map components - fallback for web platform
import React from 'react';
import { View, Text } from 'react-native';

const WebMapView = ({ children, style, ...props }) => (
  <View style={[style, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#f0f0f0', padding: 20 }]} {...props}>
    <Text style={{ fontSize: 16, color: '#666', textAlign: 'center' }}>
      📍 Map View
    </Text>
    <Text style={{ fontSize: 12, color: '#999', textAlign: 'center', marginTop: 8 }}>
      Location tracking is available on mobile devices
    </Text>
    {children}
  </View>
);

const WebMarker = ({ children }) => children || null;
const WebCircle = () => null;
const WebPolyline = () => null;
const PROVIDER_GOOGLE = 'google';

export default WebMapView;
export { WebMapView as MapView, WebMarker as Marker, WebCircle as Circle, WebPolyline as Polyline, PROVIDER_GOOGLE };
