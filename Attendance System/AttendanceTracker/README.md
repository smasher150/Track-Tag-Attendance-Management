# MarkMe - Smart Attendance Tracking App

A comprehensive React Native mobile application for employee attendance tracking using geolocation technology. MarkMe automatically captures check-in and check-out times when employees enter or leave a defined geo-fenced radius around office locations.

## 🚀 Features

### Core Functionality
- **Automatic Geofence-Based Attendance**: Automatically detects when employees enter/leave a 200-meter radius around office locations
- **Manual Check-In/Out**: Allows manual attendance for offsite work with location suggestions
- **Real-time Location Tracking**: Background location monitoring with proper permissions
- **Working Hours Calculation**: Automatic calculation of daily, weekly, and monthly working hours
- **Offline Support**: Queue attendance data when offline and sync when connection is restored

### User Interface
- **Modern Design**: Clean, intuitive interface with gradient backgrounds and smooth animations
- **Dashboard**: Real-time attendance status, geofence indicators, and working hours summaries
- **Interactive Map**: Visual representation of office locations and geofence boundaries
- **Attendance History**: Detailed view of past attendance records with filtering options
- **Profile Management**: User settings, data export, and account management

### Security & Privacy
- **Secure Authentication**: Email/phone/OTP login with persistent sessions
- **Tamper-Proof Records**: Data integrity verification and secure storage
- **Privacy Focused**: Location tracking only during work hours or within geofence areas
- **Data Encryption**: Secure data transmission and storage

## 📱 Screenshots

The app includes:
- Login/Signup screens with multiple authentication methods
- Home dashboard with geofence status and attendance summary
- Interactive map showing office locations and user position
- Detailed attendance history with weekly/monthly views
- Profile screen with settings and data management

## 🛠 Technology Stack

- **Frontend**: React Native with Expo
- **Navigation**: React Navigation (Stack & Tab navigators)
- **Location Services**: Expo Location with background tracking
- **Maps**: React Native Maps with geofencing
- **Storage**: AsyncStorage for local data persistence
- **Notifications**: Expo Notifications for attendance alerts
- **State Management**: React Hooks and Context
- **Styling**: StyleSheet with gradient backgrounds

## 📦 Installation

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn
- Expo CLI
- Android Studio (for Android development)
- Xcode (for iOS development, macOS only)

### Setup Instructions

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd MarkMe-Attendance
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm start
   ```

4. **Run on device/simulator**
   - **Android**: Press `a` in the terminal (requires Android Studio)
   - **iOS**: Press `i` in the terminal (requires Xcode, macOS only)
   - **Expo Go**: Scan QR code with Expo Go app (see push-notification note below)

### Building a development client (push notifications)

Expo Go no longer bundles the native push-notification module as of SDK 53, so any code that relies on `expo-notifications` must be tested inside a development client or a full EAS build.

#### Quick Start (Local Build)

**For Android:**
```bash
# Make sure you're in the AttendanceTracker directory
cd AttendanceTracker

# Install dependencies (if not already done)
npm install

# Build and run (this will take 5-10 minutes the first time)
npx expo run:android
```

**For iOS (macOS only):**
```bash
cd ios
pod install
cd ..
npx expo run:ios
```

#### If Build Fails

1. **Check prerequisites:**
   - Android: Android Studio installed, Java 17+, ANDROID_HOME set
   - iOS: Xcode installed, CocoaPods installed

2. **Clean and rebuild:**
   ```bash
   # Android
   cd android
   ./gradlew clean
   cd ..
   npx expo run:android
   
   # iOS
   cd ios
   pod deintegrate
   pod install
   cd ..
   npx expo run:ios
   ```

3. **Use the helper script (Windows):**
   ```powershell
   .\build-dev.ps1
   ```

4. **Or use EAS cloud build:**
   ```bash
   npm install -g eas-cli
   eas login
   eas build --profile development --platform android
   ```

#### After Build Completes

1. The app will automatically install on your device/emulator
2. Start the dev server: `npx expo start --dev-client`
3. The app should connect automatically

**📖 For detailed troubleshooting, see `DEV_BUILD_GUIDE.md`**

## 🔧 Configuration

### Environment Setup
The app uses dummy data and APIs for demonstration. In a production environment, you would need to:

1. **Configure Backend API**
   - Update API endpoints in `src/services/dataService.js`
   - Set up authentication server
   - Configure database connections

2. **Location Services**
   - Update office locations in `src/services/locationService.js`
   - Configure geofence radius and boundaries
   - Set up proper location permissions

3. **Notifications**
   - Configure push notification services
   - Set up notification icons and sounds

### App Configuration
Update `app.json` for:
- App name and bundle identifier
- Permissions and background modes
- Splash screen and icons
- Build configurations

## 🎯 Usage

### Demo Credentials
The app includes demo users for testing:

**Email Login:**
- Email: `john.doe@company.com`
- Password: `password123`

**Phone Login:**
- Phone: `+1234567890`
- OTP: `1234` (any 4-digit code works in demo)

**Admin User:**
- Email: `admin@company.com`
- Password: `admin123`

### Key Features Usage

1. **Automatic Attendance**
   - Enable location permissions
   - Enter office geofence area (simulated locations in San Francisco)
   - App automatically checks you in/out

2. **Manual Attendance**
   - Use "Manual Check In/Out" button on Attendance screen
   - Select from suggested locations
   - Confirm your attendance

3. **View Reports**
   - Check daily/weekly/monthly summaries on Home screen
   - View detailed history on Attendance screen
   - Export data from Profile screen

## 🏗 Project Structure

```
MarkMe-Attendance/
├── src/
│   ├── components/
│   │   ├── auth/           # Login/Signup screens
│   │   ├── home/           # Dashboard and home screen
│   │   ├── attendance/     # Attendance history and manual check-in
│   │   ├── map/            # Interactive map with geofences
│   │   └── profile/        # User profile and settings
│   └── services/
│       ├── authService.js      # Authentication logic
│       ├── locationService.js  # Geolocation and geofencing
│       ├── attendanceService.js # Attendance tracking logic
│       ├── dataService.js      # Data sync and storage
│       └── workingHoursService.js # Hours calculation
├── assets/                 # Images, icons, splash screens
├── App.js                 # Main app component with navigation
├── app.json              # Expo configuration
└── package.json          # Dependencies and scripts
```

## 🔒 Permissions

The app requires the following permissions:

### Android
- `ACCESS_FINE_LOCATION` - Precise location for geofencing
- `ACCESS_BACKGROUND_LOCATION` - Background location tracking
- `RECEIVE_BOOT_COMPLETED` - Restart services after device reboot
- `WAKE_LOCK` - Keep device awake for location updates
- `VIBRATE` - Notification vibrations

### iOS
- `NSLocationWhenInUseUsageDescription` - Location access during app use
- `NSLocationAlwaysAndWhenInUseUsageDescription` - Background location access
- `UIBackgroundModes` - Background location and processing

## 🚀 Deployment

### Development Build
```bash
expo build:android
expo build:ios
```

### Production Build
1. Configure EAS Build
2. Update app.json with production settings
3. Build and submit to app stores

## 🧪 Testing

The app includes comprehensive testing for:
- Geofencing accuracy and reliability
- Background location services
- Data synchronization
- User interface responsiveness
- Cross-platform compatibility

### Manual Testing
1. Test automatic check-in/out by simulating location changes
2. Verify manual attendance with different locations
3. Check data persistence and sync functionality
4. Test offline mode and data queuing

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is for demonstration purposes. In a production environment, ensure compliance with:
- Employee privacy laws
- Location data regulations
- Company policies
- App store guidelines

## 🆘 Support

For issues and questions:
1. Check the troubleshooting section
2. Review device permissions
3. Verify location services are enabled
4. Check network connectivity for sync features

## 🔮 Future Enhancements

- Integration with HR systems
- Advanced reporting and analytics
- Team management features
- Shift scheduling integration
- Biometric authentication
- Wearable device support

---

**Note**: This is a demonstration app with dummy data and simulated backend services. For production use, implement proper backend infrastructure, security measures, and compliance with local regulations.
