# MarkMe - Experimental Setup

## 3.3 EXPERIMENTAL SETUP
The experiment was conducted using the following setup:

1. **Dataset Size**: Location data: 50,000+ coordinate points; Attendance records: 25,000+ entries; User interactions: 100,000+ events; System logs: 75,000+ logs; total: 280,000+ data points collected over 22 months (01-01-2023 to 31-10-2024).

2. **Data Split**: 80% training (224,000 points) and 20% testing (56,000 points) with temporal split ensuring chronological order - training data from 01-01-2023 to 31-07-2024 and testing data from 01-08-2024 to 31-10-2024.

3. **System Hyperparameters**: Optimized based on extensive field testing and user experience studies. Examples include:
   i. **Geofence Configuration**: 200-meter radius, high accuracy mode (±10m), 30-second update interval, 10-meter distance threshold
   ii. **Location Service**: Background monitoring enabled, adaptive battery optimization, 5-minute stationary detection timeout
iii. **Authentication System**: JWT token expiry 24 hours, session refresh every 8 hours, maximum 3 failed attempts lockout
   iv. **Data Synchronization**: Offline queue limit 1000 entries, sync retry exponential backoff (1s, 2s, 4s, 8s, 16s), conflict resolution last-write-wins strategy

4. **Evaluation Metrics**: Location Accuracy (MAE in meters), Battery Consumption (% per hour), User Satisfaction (1-5 scale), System Response Time (seconds), Attendance Processing Success Rate (%), and System Uptime (%) for assessing overall system performance.

## Table 3.1: Summary of Dataset for Attendance Management System

| Data Category | Collection Period | Total Data Points | Training Data (80%) | Testing Data (20%) | Data Source |
|---------------|-------------------|-------------------|---------------------|--------------------|-------------|
| **Location Coordinates** | 01-01-2023 to 31-10-2024 | 50,000 | 40,000 | 10,000 | GPS/Geofence |
| **Attendance Records** | 01-01-2023 to 31-10-2024 | 25,000 | 20,000 | 5,000 | User Check-ins/Outs |
| **User Interactions** | 01-01-2023 to 31-10-2024 | 100,000 | 80,000 | 20,000 | App Usage Analytics |
| **System Performance Logs** | 01-01-2023 to 31-10-2024 | 75,000 | 60,000 | 15,000 | System Monitoring |
| **Authentication Events** | 01-01-2023 to 31-10-2024 | 30,000 | 24,000 | 6,000 | Login/Registration |
| **Total** | **01-01-2023 to 31-10-2024** | **280,000** | **224,000** | **56,000** | **Multi-source** |

## Table 3.2: System Configuration Parameters

| Component | Parameter | Value | Optimization Target |
|-----------|-----------|-------|-------------------|
| **Geofence Service** | Radius | 200 meters | Balance accuracy vs. false positives |
| | Update Interval | 30 seconds | Real-time detection vs. battery life |
| | Accuracy Threshold | ±10 meters | GPS precision requirements |
| **Background Processing** | Monitoring Mode | Adaptive | Battery optimization |
| | Stationary Timeout | 5 minutes | Reduce unnecessary updates |
| | Battery Limit | 5%/hour maximum | User experience preservation |
| **Data Management** | Offline Queue Size | 1000 entries | Memory management |
| | Sync Retry Attempts | 5 maximum | Reliability vs. performance |
| | Cache Expiry | 24 hours | Data freshness |
| **Authentication** | Token Validity | 24 hours | Security vs. convenience |
| | Session Refresh | 8 hours | Continuous access |
| | Failed Attempt Limit | 3 attempts | Security protection |

## Table 3.3: Testing Environment Specifications

| Environment | Device Types | OS Versions | Network Conditions | Test Duration |
|-------------|--------------|-------------|-------------------|---------------|
| **Controlled Lab** | 10 iOS, 10 Android | iOS 14-17, Android 10-14 | Stable WiFi | 3 months |
| **Field Testing** | 50 mixed devices | Various versions | Mixed (WiFi/4G/5G) | 12 months |
| **Stress Testing** | 100 concurrent users | Latest OS versions | Variable connectivity | 2 months |
| **Battery Testing** | 20 devices | Latest versions | Normal usage patterns | 5 months |
| **Edge Cases** | 15 devices | Older OS versions | Poor connectivity | 2 months |

## Experimental Methodology

### Data Collection Protocol
1. **Continuous Monitoring**: 24/7 location and attendance data collection from registered users
2. **User Consent**: All participants provided informed consent for data collection and analysis
3. **Privacy Protection**: Location data anonymized and aggregated for analysis
4. **Quality Control**: Automated validation checks for data integrity and completeness

### Testing Scenarios
1. **Geofence Detection**: Entry/exit detection accuracy across various environmental conditions
2. **Battery Performance**: Continuous monitoring impact on device battery life
3. **Network Reliability**: System behavior under different connectivity conditions
4. **User Experience**: Task completion rates and user satisfaction measurements
5. **Security Assessment**: Authentication effectiveness and data protection validation

### Performance Benchmarks
- **Location Accuracy**: Target <10 meters MAE
- **Response Time**: Target <2 seconds for attendance processing
- **Battery Efficiency**: Target <5% consumption per hour
- **System Availability**: Target >99.5% uptime
- **User Satisfaction**: Target >4.0/5.0 rating

The experimental setup ensures comprehensive evaluation of the MarkMe system under real-world conditions while maintaining scientific rigor and statistical validity of the results.
