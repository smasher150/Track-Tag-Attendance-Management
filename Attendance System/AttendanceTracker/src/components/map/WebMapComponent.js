/**
 * Web-specific map component using iframe
 * This file is only loaded on web platform
 */
import React from 'react';

// Get API key from environment variables
const GOOGLE_MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

// Create a web-compatible map using iframe
export const createWebMapView = () => {
  return class WebMapView extends React.Component {
    render() {
      const { region, style, mapType = 'roadmap' } = this.props;
      
      const { latitude, longitude, latitudeDelta } = region || {
        latitude: 12.970500,
        longitude: 80.042806,
        latitudeDelta: 0.01,
      };

      // Check if API key is available
      if (!GOOGLE_MAPS_API_KEY || GOOGLE_MAPS_API_KEY === 'your_google_maps_api_key_here') {
        return React.createElement('div', {
          style: {
            width: '100%',
            height: '100%',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: '#f5f5f5',
            border: '2px dashed #ccc',
            ...style,
          },
        }, [
          React.createElement('h3', { 
            key: 'title',
            style: { color: '#666', marginBottom: '10px' } 
          }, 'Google Maps API Key Required'),
          React.createElement('p', { 
            key: 'message',
            style: { color: '#999', textAlign: 'center', maxWidth: '300px' } 
          }, 'Please add your Google Maps API key to the .env file as EXPO_PUBLIC_GOOGLE_MAPS_API_KEY'),
        ]);
      }

      const zoom = Math.round(Math.log(360 / latitudeDelta) / Math.LN2);
      const mapUrl = `https://www.google.com/maps/embed/v1/view?key=${GOOGLE_MAPS_API_KEY}&center=${latitude},${longitude}&zoom=${zoom}&maptype=${mapType}`;

      // For web, we need to use a div with iframe
      // React Native Web will handle this
      return React.createElement('div', {
        style: {
          width: '100%',
          height: '100%',
          position: 'relative',
          ...style,
        },
        dangerouslySetInnerHTML: {
          __html: `<iframe src="${mapUrl}" width="100%" height="100%" style="border:0;" allowfullscreen loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`,
        },
      });
    }
  };
};

