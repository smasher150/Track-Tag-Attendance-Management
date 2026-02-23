# Google Maps API Key Setup Guide

## 🔐 Security Fix Applied

The exposed Google Maps API key has been moved to environment variables for security.

## 📋 Setup Instructions

### 1. Get Google Maps API Key
1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Create a new project or select existing one
3. Enable the following APIs:
   - Maps JavaScript API
   - Maps Embed API
   - Geocoding API
4. Create credentials → API Key
5. **Important**: Restrict your API key for security:
   - Application restrictions: HTTP referrers (for web) or your app bundle ID
   - API restrictions: Only enable the APIs listed above

### 2. Configure Environment Variables

#### Option A: Using .env file (Development)
```bash
# Copy the example file
cp .env.example .env

# Edit the .env file and add your API key
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=your_actual_google_maps_api_key_here
```

#### Option B: Using system environment variables (Production)
```bash
# For Unix/Linux/macOS
export EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=your_actual_google_maps_api_key_here

# For Windows
set EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=your_actual_google_maps_api_key_here
```

### 3. Restart Development Server
After setting up the environment variables, restart your Expo development server:
```bash
npx expo start --clear
```

## 🔒 Security Notes

- ✅ API key is no longer hardcoded in source code
- ✅ .env file is ignored by Git (added to .gitignore)
- ✅ Fallback UI shows when API key is missing
- ⚠️ Never commit your actual API key to version control
- ⚠️ Consider using different keys for development and production

## 🚨 What Was Fixed

**Before:**
```javascript
// EXPOSED API KEY - SECURITY RISK!
const mapUrl = `https://www.google.com/maps/embed/v1/view?key=AIzaSyC4R6AN7SmujjPUIGKdyao2Kqitzr1kiRg...`;
```

**After:**
```javascript
// SECURE - Uses environment variable
const GOOGLE_MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
```

## 🧪 Testing

1. Without API key: Shows helpful error message
2. With valid API key: Maps load correctly
3. Invalid API key: Shows Google Maps error (expected behavior)

## 📱 Platform Support

- ✅ Web: Uses iframe with secure API key
- ✅ iOS/Android: Uses react-native-maps (no API key needed in code)
- ✅ Fallback: Graceful degradation when key is missing
