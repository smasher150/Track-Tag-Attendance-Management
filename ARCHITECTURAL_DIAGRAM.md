# Attendance System Architecture Diagram

## Overview
This document outlines the comprehensive architecture of the Attendance System project, which consists of two React Native applications with different deployment approaches but shared functionality.

## System Architecture

```mermaid
graph TB
    subgraph "Mobile Applications"
        AT[AttendanceTracker<br/>Expo-based App]
        ATRN[AttendanceTrackerRN<br/>React Native CLI App]
    end
    
    subgraph "Core Architecture Layers"
        UI[UI Components Layer]
        NAV[Navigation Layer]
        SVC[Services Layer]
        DATA[Data Persistence Layer]
        SEC[Security Layer]
    end
    
    subgraph "External Services"
        GPS[GPS/Location Services]
        CAM[Camera/Face Recognition]
        NOTIF[Push Notifications]
        MAPS[Google Maps API]
    end
    
    subgraph "Data Storage"
        ASYNC[AsyncStorage]
        CACHE[Local Cache]
        SECSTORE[Secure Storage]
    end
    
    AT --> UI
    ATRN --> UI
    UI --> NAV
    NAV --> SVC
    SVC --> DATA
    SVC --> SEC
    SVC --> GPS
    SVC --> CAM
    SVC --> NOTIF
    SVC --> MAPS
    DATA --> ASYNC
    DATA --> CACHE
    SEC --> SECSTORE
```

## Application Comparison

```mermaid
graph LR
    subgraph "AttendanceTracker (Expo)"
        EXPO[Expo SDK]
        EXPO_UI[React Native + Expo Components]
        EXPO_SERV[Expo Services Bundle]
    end
    
    subgraph "AttendanceTrackerRN (CLI)"
        RNCLI[React Native CLI]
        RN_UI[React Native Components]
        RN_SERV[Native Modules]
    end
    
    subgraph "Shared Features"
        AUTH[Authentication]
        ATTEND[Attendance Tracking]
        GEO[Geofencing]
        REPORTS[Reporting]
        FACE[Face Verification]
    end
    
    EXPO --> SHARED
    RNCLI --> SHARED
    SHARED --> AUTH
    SHARED --> ATTEND
    SHARED --> GEO
    SHARED --> REPORTS
    SHARED --> FACE
```

## Service Layer Architecture

```mermaid
graph TD
    subgraph "Service Layer"
        AUTH_SVC[authService.js<br/>Authentication & User Management]
        ATTEND_SVC[attendanceService.js<br/>Attendance Tracking Logic]
        LOC_SVC[locationService.js<br/>GPS & Geofencing]
        REPORT_SVC[reportsService.js<br/>Analytics & Reporting]
        FACE_SVC[faceVerificationService.js<br/>Biometric Authentication]
        OFFLINE_SVC[offlineService.js<br/>Offline Data Sync]
        NOTIF_SVC[notificationService.js<br/>Push Notifications]
        ADMIN_SVC[adminService.js<br/>Admin Functions]
        REALTIME_SVC[realtimeService.js<br/>Real-time Updates]
        BREAK_SVC[breakService.js<br/>Break Management]
        LEAVE_SVC[leaveService.js<br/>Leave Management]
        DATA_SVC[dataService.js<br/>Data Management]
        EXPORT_SVC[exportService.js<br/>Data Export]
        TEAM_SVC[teamService.js<br/>Team Management]
        WORK_SVC[workingHoursService.js<br/>Hours Calculation]
        SCAN_SVC[scannerProfileService.js<br/>QR/Scanner]
        SHARE_SVC[reportSharingService.js<br/>Report Sharing]
        TEMPLATE_SVC[reportTemplatesService.js<br/>Report Templates]
    end
    
    subgraph "Component Layer"
        AUTH_COMP[auth/<br/>Login/Signup]
        ATTEND_COMP[attendance/<br/>Check-in/Out]
        MAP_COMP[map/<br/>Location Views]
        REPORT_COMP[reports/<br/>Analytics]
        ADMIN_COMP[admin/<br/>Management]
        PROFILE_COMP[profile/<br/>User Settings]
        TEAM_COMP[team/<br/>Team Views]
        BREAK_COMP[break/<br/>Break Management]
        FACE_COMP[face/<br/>Face Recognition]
        COMMON_COMP[common/<br/>Shared UI]
    end
    
    AUTH_SVC --> AUTH_COMP
    ATTEND_SVC --> ATTEND_COMP
    LOC_SVC --> MAP_COMP
    REPORT_SVC --> REPORT_COMP
    ADMIN_SVC --> ADMIN_COMP
    FACE_SVC --> FACE_COMP
    BREAK_SVC --> BREAK_COMP
    TEAM_SVC --> TEAM_COMP
    NOTIF_SVC --> AUTH_COMP
    NOTIF_SVC --> ATTEND_COMP
    OFFLINE_SVC --> ATTEND_COMP
    OFFLINE_SVC --> REPORT_COMP
    DATA_SVC --> REPORT_COMP
    EXPORT_SVC --> REPORT_COMP
```

## Data Flow Architecture

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant AuthService
    participant LocationService
    participant AttendanceService
    participant Storage
    participant NotificationService
    
    User->>UI: Login Request
    UI->>AuthService: Authenticate
    AuthService->>Storage: Save Session
    AuthService->>UI: User Data
    
    User->>UI: Check-in Request
    UI->>LocationService: Get Current Location
    LocationService->>LocationService: Verify Geofence
    LocationService->>AttendanceService: Location Data
    AttendanceService->>AttendanceService: Validate Check-in
    AttendanceService->>Storage: Save Attendance Record
    AttendanceService->>NotificationService: Send Confirmation
    NotificationService->>User: Push Notification
    
    User->>UI: View Reports
    UI->>AttendanceService: Request Data
    AttendanceService->>Storage: Fetch Records
    Storage->>AttendanceService: Historical Data
    AttendanceService->>UI: Processed Reports
```

## Technology Stack

### AttendanceTracker (Expo)
- **Framework**: Expo SDK 54.0.33
- **React**: 19.1.0
- **React Native**: 0.81.5
- **Navigation**: React Navigation 6.x
- **Storage**: AsyncStorage
- **Location**: Expo Location
- **Camera**: Expo Camera
- **Notifications**: Expo Notifications
- **Maps**: React Native Maps

### AttendanceTrackerRN (React Native CLI)
- **Framework**: React Native CLI
- **React**: 18.3.1
- **React Native**: 0.74.5
- **Navigation**: React Navigation (if implemented)
- **Storage**: AsyncStorage
- **Location**: React Native Community Geolocation
- **Maps**: React Native Maps
- **Permissions**: React Native Permissions

## Security Architecture

```mermaid
graph TB
    subgraph "Security Layer"
        AUTH_LAYER[Authentication Layer]
        SEC_STORE[Secure Storage]
        PERM[Permission Management]
        DATA_ENC[Data Encryption]
        API_SEC[API Security]
    end
    
    subgraph "Authentication Methods"
        EMAIL_PASS[Email/Password]
        FACE_AUTH[Face Recognition]
        BIOMETRIC[Biometric Auth]
        SESSION[Session Management]
    end
    
    subgraph "Permission Controls"
        LOC_PERM[Location Permissions]
        CAM_PERM[Camera Permissions]
        NOTIF_PERM[Notification Permissions]
        BACK_PERM[Background Processing]
    end
    
    AUTH_LAYER --> EMAIL_PASS
    AUTH_LAYER --> FACE_AUTH
    AUTH_LAYER --> BIOMETRIC
    AUTH_LAYER --> SESSION
    
    AUTH_LAYER --> SEC_STORE
    SEC_STORE --> DATA_ENC
    
    PERM --> LOC_PERM
    PERM --> CAM_PERM
    PERM --> NOTIF_PERM
    PERM --> BACK_PERM
```

## Geofencing Architecture

```mermaid
graph LR
    subgraph "Location Services"
        GPS[GPS Hardware]
        LOC_API[Location API]
        GEO_ENGINE[Geofence Engine]
    end
    
    subgraph "Geofence Logic"
        OFFICE_LOC[Office Locations]
        RADIUS_CALC[Radius Calculation]
        ENTRY_DETECT[Entry Detection]
        EXIT_DETECT[Exit Detection]
    end
    
    subgraph "Attendance Integration"
        AUTO_CHECKIN[Auto Check-in]
        AUTO_CHECKOUT[Auto Check-out]
        MANUAL_OVERRIDE[Manual Override]
    end
    
    GPS --> LOC_API
    LOC_API --> GEO_ENGINE
    GEO_ENGINE --> OFFICE_LOC
    OFFICE_LOC --> RADIUS_CALC
    RADIUS_CALC --> ENTRY_DETECT
    RADIUS_CALC --> EXIT_DETECT
    ENTRY_DETECT --> AUTO_CHECKIN
    EXIT_DETECT --> AUTO_CHECKOUT
    AUTO_CHECKIN --> MANUAL_OVERRIDE
    AUTO_CHECKOUT --> MANUAL_OVERRIDE
```

## Component Hierarchy

```mermaid
graph TD
    App[App.js/App.tsx]
    
    subgraph "Navigation Structure"
        AuthStack[Authentication Stack]
        MainTabs[Main Tab Navigator]
        AdminStack[Admin Stack]
    end
    
    subgraph "Screen Components"
        Login[LoginScreen]
        Signup[SignupScreen]
        Home[HomeScreen]
        Attendance[AttendanceScreen]
        Map[MapScreen]
        Reports[ReportsScreen]
        Profile[ProfileScreen]
        Teams[TeamsScreen]
        Admin[AdminScreen]
    end
    
    App --> AuthStack
    App --> MainTabs
    App --> AdminStack
    
    AuthStack --> Login
    AuthStack --> Signup
    
    MainTabs --> Home
    MainTabs --> Attendance
    MainTabs --> Map
    MainTabs --> Reports
    MainTabs --> Profile
    MainTabs --> Teams
    
    AdminStack --> Admin
```

## Key Architectural Patterns

### 1. Service-Oriented Architecture
- Modular service layer with clear separation of concerns
- Each service handles specific business logic
- Services are reusable across both applications

### 2. Component-Based UI Architecture
- Reusable UI components organized by feature
- Clear component hierarchy
- Shared components for common functionality

### 3. Data Persistence Strategy
- AsyncStorage for local data storage
- Offline-first approach with sync capabilities
- Secure storage for sensitive data

### 4. Security-First Design
- Multi-factor authentication (password + face recognition)
- Secure session management
- Permission-based access control

### 5. Location-Aware Architecture
- GPS integration for real-time tracking
- Geofencing for automatic attendance
- Background location monitoring

## Deployment Architecture

```mermaid
graph TB
    subgraph "Development Environment"
        DEV_EXPO[Expo Development Server]
        DEV_METRO[Metro Bundler]
        DEV_RN[React Native Packager]
    end
    
    subgraph "Build Process"
        EXPO_BUILD[Expo Build Service]
        RN_BUILD[Native Build Process]
        EAS_BUILD[EAS Build]
    end
    
    subgraph "Deployment Targets"
        ANDROID[Android APK/AAB]
        IOS[iOS IPA]
        WEB[Web Application]
    end
    
    DEV_EXPO --> EXPO_BUILD
    DEV_METRO --> EXPO_BUILD
    DEV_RN --> RN_BUILD
    EXPO_BUILD --> EAS_BUILD
    RN_BUILD --> ANDROID
    RN_BUILD --> IOS
    EXPO_BUILD --> WEB
    EAS_BUILD --> ANDROID
    EAS_BUILD --> IOS
```

## Performance Considerations

### 1. Memory Management
- Efficient data caching strategies
- Component lifecycle optimization
- Service instance management

### 2. Battery Optimization
- Smart location tracking
- Background task optimization
- Efficient notification handling

### 3. Network Efficiency
- Offline data synchronization
- Request batching
- Data compression

## Scalability Architecture

```mermaid
graph LR
    subgraph "Current Scale"
        SINGLE_USER[Single User Device]
        LOCAL_DATA[Local Storage]
        BASIC_SERVICES[Core Services]
    end
    
    subgraph "Future Scalability"
        MULTI_USER[Multi-User Support]
        CLOUD_SYNC[Cloud Synchronization]
        ENTERPRISE[Enterprise Features]
        API_INTEGRATION[API Integration]
    end
    
    SINGLE_USER --> MULTI_USER
    LOCAL_DATA --> CLOUD_SYNC
    BASIC_SERVICES --> ENTERPRISE
    ENTERPRISE --> API_INTEGRATION
```

## Summary

The Attendance System architecture demonstrates a well-structured, scalable approach to mobile application development with:

- **Dual Application Strategy**: Both Expo and React Native CLI implementations
- **Modular Service Layer**: 18 specialized services handling different aspects
- **Component-Based UI**: Organized by feature with reusable components
- **Security-First Design**: Multi-factor authentication and secure data handling
- **Location-Aware Features**: Advanced geofencing and GPS integration
- **Offline-First Approach**: Robust offline functionality with sync capabilities
- **Cross-Platform Compatibility**: iOS, Android, and Web support

This architecture provides a solid foundation for current functionality while allowing for future expansion and enterprise-level features.
