import React from 'react';

// Web-only map components - no react-native-maps imports
export const WebMapView = ({ children, style, ...props }) => (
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

export const WebMarker = ({ children }) => children || null;
export const WebCircle = () => null;
export const WebPolyline = () => null;
export const PROVIDER_GOOGLE_WEB = 'google';

export default WebMapView;
