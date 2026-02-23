# MarkMe - Attendance Tracking System

A comprehensive attendance tracking system built with React Native, featuring geofencing, face recognition, and real-time monitoring capabilities.

## Project Overview

MarkMe is an advanced attendance management system designed to streamline attendance tracking for organizations. The system includes mobile applications for both React Native and standard React implementations, along with extensive documentation and research analysis.

## Features

- **Geofencing-based Attendance**: Automatic check-in/check-out based on location
- **Face Recognition**: Secure biometric authentication
- **Real-time Monitoring**: Live attendance tracking and reporting
- **Multi-platform Support**: React Native and React applications
- **Offline Support**: Continue functioning without internet connectivity
- **Admin Dashboard**: Comprehensive management interface
- **Break Management**: Track work breaks and overtime
- **Team Management**: Organize and monitor team attendance

## Project Structure

```
├── Attendance System/
│   ├── AttendanceTracker/          # React Native App
│   ├── AttendanceTrackerRN/       # React Native TypeScript App
│   └── src/services/              # Shared Services
├── Documentation/                  # Research and Analysis Papers
└── Configuration Files            # Package configurations
```

## Applications

### AttendanceTracker (React Native)
- Main React Native application
- JavaScript implementation
- Android and iOS support

### AttendanceTrackerRN (React Native TypeScript)
- TypeScript implementation
- Enhanced type safety
- Modern React Native features

## Documentation

The project includes comprehensive research and analysis:

- **System Architecture**: Detailed architectural diagrams
- **Research Papers**: Academic analysis and methodologies
- **Performance Analysis**: System metrics and benchmarks
- **Technical Challenges**: Solutions and implementations
- **User Experience**: Interface design and usability studies

## Getting Started

### Prerequisites
- Node.js (v14 or higher)
- React Native CLI
- Android Studio (for Android development)
- Xcode (for iOS development)

### Installation

1. Clone the repository
2. Navigate to the desired app directory:
   ```bash
   cd "Attendance System/AttendanceTracker"
   # or
   cd "Attendance System/AttendanceTrackerRN"
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Configure environment variables (see `.env.example`)
5. Run the application:
   ```bash
   # For Android
   npx react-native run-android
   
   # For iOS
   npx react-native run-ios
   ```

## Configuration

### Environment Setup
Copy `.env.example` to `.env` and configure:
- API endpoints
- Database connections
- Authentication credentials
- Geofencing parameters

### API Keys
Follow the `API_KEY_SETUP.md` instructions for configuring required services.

## Technology Stack

- **Frontend**: React Native, React
- **Backend**: Node.js services
- **Database**: Configurable (MongoDB/PostgreSQL recommended)
- **Authentication**: JWT-based
- **Location Services**: GPS/Geofencing APIs
- **Face Recognition**: ML Kit or similar
- **Real-time**: WebSocket connections

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is proprietary and confidential. All rights reserved.

## Contact

For project inquiries and support, please refer to the project documentation.

---

**Note**: This project contains sensitive attendance and biometric data. Ensure proper security measures and compliance with data protection regulations when deploying.
