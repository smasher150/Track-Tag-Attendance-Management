# Development Build Guide

This guide will help you build and run a development client for testing push notifications and other native features.

## Prerequisites

### For Android:
- [Android Studio](https://developer.android.com/studio) installed
- Android SDK (API level 33 or higher)
- Java Development Kit (JDK) 17 or higher
- An Android device or emulator

### For iOS (macOS only):
- [Xcode](https://developer.apple.com/xcode/) installed
- CocoaPods installed (`sudo gem install cocoapods`)
- An iOS device or simulator

## Method 1: Local Build (Recommended for Testing)

### Android Development Build

1. **Make sure you're in the project directory:**
   ```bash
   cd AttendanceTracker
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Build and run on Android:**
   ```bash
   npx expo run:android
   ```

   This will:
   - Build the native Android app
   - Install it on your connected device/emulator
   - Start the Metro bundler

4. **If you get errors, try:**
   ```bash
   # Clean build
   cd android
   ./gradlew clean
   cd ..
   npx expo run:android
   ```

### iOS Development Build (macOS only)

1. **Install CocoaPods dependencies:**
   ```bash
   cd ios
   pod install
   cd ..
   ```

2. **Build and run on iOS:**
   ```bash
   npx expo run:ios
   ```

   This will:
   - Build the native iOS app
   - Install it on your simulator/device
   - Start the Metro bundler

## Method 2: EAS Build (Cloud Build)

If local builds don't work or you want to build in the cloud:

1. **Install EAS CLI globally:**
   ```bash
   npm install -g eas-cli
   ```

2. **Login to your Expo account:**
   ```bash
   eas login
   ```

3. **Configure EAS (if not already done):**
   ```bash
   eas build:configure
   ```

4. **Build for Android:**
   ```bash
   eas build --profile development --platform android
   ```

5. **Build for iOS:**
   ```bash
   eas build --profile development --platform ios
   ```

6. **After build completes, download and install the APK/IPA:**
   - Android: Download the `.apk` file and install on your device
   - iOS: Install via TestFlight or download the `.ipa`

7. **Start the development server:**
   ```bash
   npx expo start --dev-client
   ```

## Common Issues and Solutions

### Issue: "Command not found: expo"
**Solution:**
```bash
npm install -g expo-cli
# OR use npx (recommended)
npx expo run:android
```

### Issue: Android build fails with Gradle errors
**Solution:**
1. Check Java version: `java -version` (should be 17+)
2. Set JAVA_HOME environment variable
3. Clean and rebuild:
   ```bash
   cd android
   ./gradlew clean
   cd ..
   npx expo run:android
   ```

### Issue: "SDK location not found"
**Solution:**
1. Open Android Studio
2. Go to Settings → Appearance & Behavior → System Settings → Android SDK
3. Copy the SDK location path
4. Set ANDROID_HOME environment variable to that path

### Issue: iOS build fails with CocoaPods errors
**Solution:**
```bash
cd ios
pod deintegrate
pod install
cd ..
npx expo run:ios
```

### Issue: "Unable to resolve module"
**Solution:**
```bash
# Clear cache and reinstall
rm -rf node_modules
npm install
npx expo start --clear
```

### Issue: Build succeeds but app crashes on launch
**Solution:**
1. Check Metro bundler is running
2. Make sure you're using `expo start --dev-client` (not regular `expo start`)
3. Check device logs: `adb logcat` (Android) or Xcode console (iOS)

## Running the App After Build

Once you have the development client installed:

1. **Start the development server:**
   ```bash
   npx expo start --dev-client
   ```

2. **Open the app on your device:**
   - The app should automatically connect to Metro
   - Or scan the QR code if prompted

3. **Test push notifications:**
   - Go to Profile → Settings → Notifications
   - Try sending a test notification
   - It should work now (unlike in Expo Go)

## Verification

To verify the development build is working:

1. ✅ App launches without errors
2. ✅ Metro bundler connects successfully
3. ✅ Push notifications work (no Expo Go warnings)
4. ✅ Native features (location, notifications) function properly

## Next Steps

- If you encounter specific errors, check the error message and refer to the troubleshooting section above
- For more help, visit: https://docs.expo.dev/develop/development-builds/introduction/

