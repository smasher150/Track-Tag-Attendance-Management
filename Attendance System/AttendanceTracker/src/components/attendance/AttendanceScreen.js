import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  FlatList,
  ActivityIndicator,
  TextInput,
  Animated,
  Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import attendanceService from '../../services/attendanceService';
import locationService from '../../services/locationService';
import breakService from '../../services/breakService';
import leaveService from '../../services/leaveService';
import realtimeService from '../../services/realtimeService';
import authService from '../../services/authService';
import scannerProfileService from '../../services/scannerProfileService';
import BreakTrackingModal from '../break/BreakTrackingModal';
import StudentIdScannerModal from '../scanner/StudentIdScannerModal';

const AnimatedTouchableOpacity = Animated.createAnimatedComponent(TouchableOpacity);

const AttendanceScreen = ({ navigation }) => {
  const screenOpacity = useRef(new Animated.Value(0)).current;
  const screenTranslateY = useRef(new Animated.Value(10)).current;

  const calendarOpacity = useRef(new Animated.Value(1)).current;
  const calendarTranslateX = useRef(new Animated.Value(0)).current;

  const listOpacity = useRef(new Animated.Value(1)).current;
  const listTranslateY = useRef(new Animated.Value(0)).current;

  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [currentSession, setCurrentSession] = useState(null);
  const [selectedPeriod, setSelectedPeriod] = useState('week'); // 'week', 'month', 'all'
  const [showManualModal, setShowManualModal] = useState(false);
  const [suggestedLocations, setSuggestedLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [manualLoading, setManualLoading] = useState(false);
  const [currentBreak, setCurrentBreak] = useState(null);
  const [showBreakModal, setShowBreakModal] = useState(false);
  const [todayBreaks, setTodayBreaks] = useState([]);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'calendar'
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [calendarData, setCalendarData] = useState([]);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(null);
  const [calendarExpanded, setCalendarExpanded] = useState(true);
  const [leaveModalVisible, setLeaveModalVisible] = useState(false);
  const [leaveType, setLeaveType] = useState('Sick');
  const [leaveStartDate, setLeaveStartDate] = useState('');
  const [leaveEndDate, setLeaveEndDate] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [showStudentScanner, setShowStudentScanner] = useState(false);

  // Check if current user is admin
  const isAdmin = currentUser?.role === 'admin';

  const calendarExpand = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    loadAttendanceData();
    
    // Listen for attendance changes
    const handleAttendanceChange = (event) => {
      console.log('Attendance screen - Attendance change detected:', event);
      
      // Refresh attendance data to show real-time changes
      loadAttendanceData();
    };

    realtimeService.on('attendance-change', handleAttendanceChange);

    return () => {
      realtimeService.off('attendance-change', handleAttendanceChange);
    };
  }, [selectedPeriod]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(screenOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(screenTranslateY, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, [screenOpacity, screenTranslateY]);

  useEffect(() => {
    if (viewMode !== 'list') return;

    listOpacity.setValue(0);
    listTranslateY.setValue(8);

    Animated.parallel([
      Animated.timing(listOpacity, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(listTranslateY, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start();
  }, [attendanceRecords, viewMode, listOpacity, listTranslateY]);

  const loadAttendanceData = async () => {
    try {
      setLoading(true);
      await attendanceService.initialize();
      await breakService.initialize();

      const user = await authService.getCurrentUser();
      setCurrentUser(user);
      
      const session = attendanceService.getCurrentSession();
      setCurrentSession(session);
      
      // Load current break
      const currentBreakData = await breakService.getCurrentBreak();
      setCurrentBreak(currentBreakData);
      
      // Load today's breaks
      const todayBreaksData = await breakService.getBreaksForDate(new Date().toISOString());
      setTodayBreaks(todayBreaksData);
      
      let records = [];
      if (selectedPeriod === 'week') {
        const weeklyData = attendanceService.getWeeklyAttendance();
        records = weeklyData.records;
      } else if (selectedPeriod === 'month') {
        const monthlyData = attendanceService.getMonthlyAttendance();
        records = monthlyData.records;
      } else {
        records = attendanceService.getAttendanceRecords();
      }
      
      setAttendanceRecords(records);

      // Also refresh calendar data for the current month
      await loadCalendarData(calendarMonth);
    } catch (error) {
      console.error('Error loading attendance data:', error);
      Alert.alert('Error', 'Failed to load attendance data');
    } finally {
      setLoading(false);
    }
  };

  const loadCalendarData = async (monthDate) => {
    try {
      const user = await authService.getCurrentUser();
      if (!user) {
        setCalendarData([]);
        return;
      }

      const year = monthDate.getFullYear();
      const monthIndex = monthDate.getMonth();
      const monthly = attendanceService.getMonthlyAttendance(year, monthIndex);
      const attendanceByDate = {};
      monthly.records.forEach(r => {
        attendanceByDate[r.date] = r;
      });

      const leaveDays = await leaveService.getUserLeaveDaysForMonth(user.id, year, monthIndex);
      const leaveSet = new Set(leaveDays);

      const days = [];
      const firstDay = new Date(year, monthIndex, 1);
      const lastDay = new Date(year, monthIndex + 1, 0);
      const today = new Date();

      for (let d = new Date(firstDay); d <= lastDay; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split('T')[0];
        const record = attendanceByDate[dateStr];
        const isFuture = d > today;
        let status = 'none';

        if (record && record.totalHours > 0) {
          status = 'present';
        } else if (leaveSet.has(dateStr)) {
          status = 'leave';
        } else if (!isFuture && d.getDay() !== 0 && d.getDay() !== 6) {
          status = 'absent';
        }

        days.push({
          date: new Date(d),
          dateStr,
          status,
        });
      }

      setCalendarData(days);
    } catch (error) {
      console.error('Error loading calendar data:', error);
      setCalendarData([]);
    }
  };

  const handleManualCheckIn = async () => {
    try {
      setManualLoading(true);
      const locations = await locationService.getSuggestedLocations();
      setSuggestedLocations(locations);
      setShowManualModal(true);
    } catch (error) {
      Alert.alert('Error', 'Failed to get location suggestions');
    } finally {
      setManualLoading(false);
    }
  };

  const handleManualCheckOut = async () => {
    try {
      setManualLoading(true);
      const locations = await locationService.getSuggestedLocations();
      setSuggestedLocations(locations);
      setShowManualModal(true);
    } catch (error) {
      Alert.alert('Error', 'Failed to get location suggestions');
    } finally {
      setManualLoading(false);
    }
  };

  const performManualAction = async (location) => {
    try {
      setManualLoading(true);
      setShowManualModal(false);
      
      let result;
      if (currentSession) {
        // Check out
        result = await attendanceService.manualCheckOut(location, location.name);
        Alert.alert(
          'Check-Out Successful',
          `You've been checked out from ${location.name}.\nTotal hours: ${result.totalHours}h`
        );
      } else {
        // Check in
        result = await attendanceService.manualCheckIn(location, location.name);
        Alert.alert(
          'Check-In Successful',
          `You've been checked in at ${location.name}`
        );
      }
      
      await loadAttendanceData();
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setManualLoading(false);
    }
  };

  const handleBreakStart = (breakData) => {
    setCurrentBreak(breakData);
    setShowBreakModal(false);
    loadAttendanceData();
  };

  const handleBreakEnd = (breakData) => {
    setCurrentBreak(null);
    setShowBreakModal(false);
    loadAttendanceData();
  };

  const handleBreakToggle = () => {
    if (currentBreak) {
      // End current break
      breakService.endBreak().then(handleBreakEnd).catch(error => {
        Alert.alert('Error', 'Failed to end break');
      });
    } else {
      // Show break selection modal
      setShowBreakModal(true);
    }
  };

  const submitLeaveRequest = async () => {
    if (!leaveStartDate) {
      Alert.alert('Validation', 'Please enter a start date (YYYY-MM-DD).');
      return;
    }

    try {
      setSubmittingLeave(true);
      await leaveService.requestLeave({
        startDate: leaveStartDate,
        endDate: leaveEndDate || leaveStartDate,
        type: leaveType,
        reason: leaveReason,
      });
      setLeaveModalVisible(false);
      Alert.alert('Success', 'Leave request submitted for approval.');
      await loadCalendarData(calendarMonth);
    } catch (error) {
      console.error('Error requesting leave:', error);
      Alert.alert('Error', error.message || 'Failed to submit leave request');
    } finally {
      setSubmittingLeave(false);
    }
  };

  // Safe utility functions with null checks
  const formatTime = (timestamp) => {
    if (!timestamp) return 'N/A';
    try {
      return new Date(timestamp).toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    } catch (error) {
      console.error('Error formatting time:', error);
      return 'Invalid Time';
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch (error) {
      console.error('Error formatting date:', error);
      return 'Invalid Date';
    }
  };

  const getLocationName = (record) => {
    if (!record) return 'Unknown Location';
    if (record?.office?.name) return record.office.name;
    if (record?.locationName) return record.locationName;
    return 'Unknown Location';
  };


  const renderAttendanceItem = ({ item }) => {
    if (!item) return null;
    
    return (
      <View style={styles.attendanceItem}>
        <View style={styles.attendanceHeader}>
          <Text style={styles.attendanceDate}>{formatDate(item.date)}</Text>
          <View style={styles.typeIndicator}>
            <Ionicons 
              name={item.type === 'auto' ? 'location' : 'hand-left'} 
              size={16} 
              color={item.type === 'auto' ? '#4CAF50' : '#FF9800'} 
            />
            <Text style={[
              styles.typeText,
              { color: item.type === 'auto' ? '#4CAF50' : '#FF9800' }
            ]}>
              {item.type === 'auto' ? 'Auto' : 'Manual'}
            </Text>
          </View>
        </View>
        
        <View style={styles.attendanceDetails}>
          <View style={styles.timeRow}>
            {item.checkIn && (
              <View style={styles.timeItem}>
                <Text style={styles.timeLabel}>Check In</Text>
                <Text style={styles.timeValue}>{formatTime(item.checkIn.timestamp)}</Text>
                <Text style={styles.locationText}>{getLocationName(item.checkIn)}</Text>
              </View>
            )}
            
            {item.checkOut && (
              <View style={styles.timeItem}>
                <Text style={styles.timeLabel}>Check Out</Text>
                <Text style={styles.timeValue}>{formatTime(item.checkOut.timestamp)}</Text>
                <Text style={styles.locationText}>{getLocationName(item.checkOut)}</Text>
              </View>
            )}
          </View>
          
          {item.totalHours && (
            <View style={styles.totalHours}>
              <Text style={styles.hoursText}>Total: {item.totalHours}h</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  const renderLocationItem = ({ item }) => (
    <TouchableOpacity
      style={styles.locationItem}
      onPress={() => performManualAction(item)}
    >
      <View style={styles.locationInfo}>
        <Ionicons 
          name={item.type === 'office' ? 'business' : 'location'} 
          size={24} 
          color="#667eea" 
        />
        <View style={styles.locationDetails}>
          <Text style={styles.locationName}>{item.name}</Text>
          {item.distance > 0 && (
            <Text style={styles.locationDistance}>
              {(item.distance / 1000).toFixed(2)} km away
            </Text>
          )}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#ccc" />
    </TouchableOpacity>
  );

  const ScaleTouchable = ({ style, onPress, disabled, children }) => {
    const scale = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => {
      Animated.timing(scale, {
        toValue: 0.99,
        duration: 120,
        useNativeDriver: true,
      }).start();
    };

    const handlePressOut = () => {
      Animated.timing(scale, {
        toValue: 1,
        duration: 120,
        useNativeDriver: true,
      }).start();
    };

    return (
      <AnimatedTouchableOpacity
        style={[style, { transform: [{ scale }] }]}
        onPress={onPress}
        disabled={disabled}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.9}
      >
        {children}
      </AnimatedTouchableOpacity>
    );
  };

  const renderCalendar = () => {
    const handleChangeMonth = (direction) => {
      const dir = direction === 'next' ? 1 : -1;
      const slideDistance = Dimensions.get('window').width * 0.7;

      calendarOpacity.stopAnimation();
      calendarTranslateX.stopAnimation();

      Animated.parallel([
        Animated.timing(calendarOpacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(calendarTranslateX, {
          toValue: -dir * slideDistance,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (!finished) return;

        const newMonth = new Date(calendarMonth);
        newMonth.setMonth(newMonth.getMonth() + dir);
        setCalendarMonth(newMonth);
        loadCalendarData(newMonth);

        calendarTranslateX.setValue(dir * slideDistance);
        Animated.parallel([
          Animated.timing(calendarOpacity, {
            toValue: 1,
            duration: 220,
            useNativeDriver: true,
          }),
          Animated.timing(calendarTranslateX, {
            toValue: 0,
            duration: 220,
            useNativeDriver: true,
          }),
        ]).start();
      });
    };

    const handleToggleCalendarExpanded = () => {
      const nextExpanded = !calendarExpanded;
      setCalendarExpanded(nextExpanded);
      Animated.timing(calendarExpand, {
        toValue: nextExpanded ? 1 : 0,
        duration: 220,
        useNativeDriver: false,
      }).start();
    };

    const getStatusColor = (status) => {
      switch (status) {
        case 'present':
          return '#4CAF50';
        case 'leave':
          return '#3f51b5';
        case 'absent':
          return '#F44336';
        default:
          return '#e0e0e0';
      }
    };

    const monthTitle = calendarMonth.toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });

    const weekdays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

    const innerWidth = Dimensions.get('window').width - 40 - 24;
    const cellSize = innerWidth / 7;
    const estimatedCalendarContentHeight = Math.round(cellSize * 6 + 70);

    const CalendarDayCell = ({ day }) => {
      const scale = useRef(new Animated.Value(1)).current;
      const inkOpacity = useRef(new Animated.Value(0)).current;
      const isSelected = selectedCalendarDate === day.dateStr;

      const handlePress = () => {
        setSelectedCalendarDate(day.dateStr);

        scale.stopAnimation();
        inkOpacity.stopAnimation();

        inkOpacity.setValue(0);

        Animated.parallel([
          Animated.sequence([
            Animated.timing(scale, {
              toValue: 0.96,
              duration: 90,
              useNativeDriver: true,
            }),
            Animated.spring(scale, {
              toValue: 1,
              friction: 4,
              tension: 220,
              useNativeDriver: true,
            }),
          ]),
          Animated.sequence([
            Animated.timing(inkOpacity, {
              toValue: 1,
              duration: 60,
              useNativeDriver: true,
            }),
            Animated.timing(inkOpacity, {
              toValue: 0,
              duration: 320,
              useNativeDriver: true,
            }),
          ]),
        ]).start();
      };

      return (
        <AnimatedTouchableOpacity
          style={[
            styles.calendarCell,
            { backgroundColor: getStatusColor(day.status), transform: [{ scale }] },
            isSelected && styles.calendarCellSelected,
          ]}
          onPress={handlePress}
          activeOpacity={0.9}
        >
          <Text style={styles.calendarCellText}>{day.date.getDate()}</Text>
          <Animated.View
            pointerEvents="none"
            style={[styles.calendarInk, { opacity: inkOpacity }]}
          />
        </AnimatedTouchableOpacity>
      );
    };

    return (
      <View style={styles.calendarContainer}>
        <View style={styles.calendarHeader}>
          <TouchableOpacity onPress={() => handleChangeMonth('prev')}>
            <Ionicons name="chevron-back" size={20} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.calendarTitleButton}
            onPress={handleToggleCalendarExpanded}
            activeOpacity={0.7}
          >
            <Text style={styles.calendarTitle}>{monthTitle}</Text>
            <Ionicons
              name={calendarExpanded ? 'chevron-up' : 'chevron-down'}
              size={18}
              color="#333"
              style={styles.calendarTitleChevron}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleChangeMonth('next')}>
            <Ionicons name="chevron-forward" size={20} color="#333" />
          </TouchableOpacity>
        </View>

        <View style={styles.calendarWeekdays}>
          {weekdays.map((day, index) => (
            <Text key={`${day}-${index}`} style={styles.calendarWeekday}>
              {day}
            </Text>
          ))}
        </View>

        <Animated.View
          style={{
            height: calendarExpand.interpolate({
              inputRange: [0, 1],
              outputRange: [0, estimatedCalendarContentHeight],
            }),
            opacity: calendarExpand,
            overflow: 'hidden',
          }}
        >
          <Animated.View
            style={{
              opacity: calendarOpacity,
              transform: [{ translateX: calendarTranslateX }],
            }}
          >
            <View style={styles.calendarGrid}>
              {calendarData.map((day) => (
                <CalendarDayCell key={day.dateStr} day={day} />
              ))}
            </View>

            <View style={styles.calendarLegend}>
              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: getStatusColor('present') },
                  ]}
                />
                <Text style={styles.legendText}>Present</Text>
              </View>
              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: getStatusColor('leave') },
                  ]}
                />
                <Text style={styles.legendText}>Leave</Text>
              </View>
              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: getStatusColor('absent') },
                  ]}
                />
                <Text style={styles.legendText}>Absent</Text>
              </View>
            </View>
          </Animated.View>
        </Animated.View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Loading attendance data...</Text>
      </View>
    );
  }

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: screenOpacity,
          transform: [{ translateY: screenTranslateY }],
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Attendance</Text>
        
        {/* Admin Message - No attendance required */}
        {isAdmin ? (
          <View style={styles.adminMessageContainer}>
            <Ionicons name="shield-checkmark" size={24} color="#4CAF50" />
            <Text style={styles.adminMessageText}>
              Admin users are not required to track attendance
            </Text>
          </View>
        ) : (
          <>
            {/* Current Status */}
            {currentSession ? (
              <View style={styles.statusContainer}>
                <View style={styles.statusIndicator}>
                  <View style={styles.statusDot} />
                  <Text style={styles.statusText}>Checked In</Text>
                </View>
                <Text style={styles.statusTime}>
                  Since {formatTime(currentSession.timestamp)}
                </Text>
              </View>
            ) : (
              <View style={styles.statusContainer}>
                <Text style={styles.statusText}>Not Checked In</Text>
              </View>
            )}
          </>
        )}
      </View>

      {/* Admin View - No attendance tracking */}
      {isAdmin ? (
        <View style={styles.adminContainer}>
          <View style={styles.adminMessageCard}>
            <Ionicons name="information-circle" size={48} color="#667eea" />
            <Text style={styles.adminMessageTitle}>No Attendance Required</Text>
            <Text style={styles.adminMessageDescription}>
              As an administrator, you have access to manage attendance but are not required to track your own attendance. You can view and manage student attendance from the Admin panel.
            </Text>
            <TouchableOpacity
              style={styles.adminDashboardButton}
              onPress={() => navigation.navigate('Admin')}
            >
              <Ionicons name="settings" size={20} color="#fff" />
              <Text style={styles.adminDashboardButtonText}>Go to Admin Dashboard</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <>
          {/* Manual Action Button */}
          <View style={styles.actionContainer}>
            <ScaleTouchable
              style={[
                styles.manualButton,
                currentSession ? styles.checkOutButton : styles.checkInButton
              ]}
              onPress={currentSession ? handleManualCheckOut : handleManualCheckIn}
              disabled={manualLoading}
            >
              {manualLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons 
                    name={currentSession ? 'log-out' : 'log-in'} 
                    size={24} 
                    color="#fff" 
                  />
                  <Text style={styles.manualButtonText}>
                    Manual {currentSession ? 'Check Out' : 'Check In'}
                  </Text>
                </>
              )}
            </ScaleTouchable>
            {/* Request Leave Button - only for non-admin users */}
            <ScaleTouchable
              style={styles.leaveRequestButton}
              onPress={() => setLeaveModalVisible(true)}
            >
              <Ionicons name="calendar" size={18} color="#fff" />
              <Text style={styles.leaveRequestText}>Request Leave</Text>
            </ScaleTouchable>
            {/* Student ID Scanner Button */}
            <ScaleTouchable
              style={styles.scannerButton}
              onPress={() => setShowStudentScanner(true)}
            >
              <Ionicons name="card" size={18} color="#fff" />
              <Text style={styles.scannerButtonText}>ID Scanner</Text>
            </ScaleTouchable>
          </View>

          {/* Break Tracking Section - Only show if checked in */}
          {currentSession && (
            <View style={styles.breakContainer}>
              <View style={styles.breakHeader}>
                <Ionicons name="pause-circle" size={24} color="#FF9800" />
                <Text style={styles.breakTitle}>Break Tracking</Text>
              </View>
              
              {currentBreak ? (
                <View style={styles.currentBreakCard}>
              <View style={styles.currentBreakInfo}>
                <Ionicons name="play-circle" size={32} color="#4CAF50" />
                <View style={styles.currentBreakDetails}>
                  <Text style={styles.currentBreakType}>
                    {currentBreak.type.charAt(0).toUpperCase() + currentBreak.type.slice(1)} Break
                  </Text>
                  <Text style={styles.currentBreakTime}>
                    Started at {formatTime(currentBreak.startTime)}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.endBreakButton}
                onPress={handleBreakToggle}
              >
                <Ionicons name="stop" size={20} color="#fff" />
                <Text style={styles.endBreakButtonText}>End Break</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.startBreakButton}
              onPress={handleBreakToggle}
            >
              <Ionicons name="play-circle-outline" size={24} color="#FF9800" />
              <Text style={styles.startBreakButtonText}>Start Break</Text>
            </TouchableOpacity>
          )}

          {/* Today's Breaks Summary */}
          {todayBreaks.length > 0 && (
            <View style={styles.breaksSummary}>
              <Text style={styles.breaksSummaryTitle}>Today's Breaks</Text>
              <View style={styles.breaksList}>
                {todayBreaks.slice(0, 3).map((breakItem, index) => (
                  <View key={breakItem.id} style={styles.breakItem}>
                    <View style={styles.breakItemInfo}>
                      <Text style={styles.breakItemType}>
                        {breakItem.type.charAt(0).toUpperCase() + breakItem.type.slice(1)}
                      </Text>
                      <Text style={styles.breakItemTime}>
                        {formatTime(breakItem.startTime)} - {breakItem.endTime ? formatTime(breakItem.endTime) : 'Active'}
                      </Text>
                    </View>
                    {breakItem.duration && (
                      <Text style={styles.breakItemDuration}>
                        {breakItem.duration}m
                      </Text>
                    )}
                  </View>
                ))}
                {todayBreaks.length > 3 && (
                  <Text style={styles.moreBreaksText}>
                    +{todayBreaks.length - 3} more breaks
                  </Text>
                )}
              </View>
            </View>
          )}
        </View>
      )}

      {/* View Mode Selector (List / Calendar) */}
      <View style={styles.viewModeSelector}>
        {['list', 'calendar'].map(mode => (
          <TouchableOpacity
            key={mode}
            style={[
              styles.viewModeButton,
              viewMode === mode && styles.activeViewModeButton,
            ]}
            onPress={() => setViewMode(mode)}
          >
            <Text
              style={[
                styles.viewModeButtonText,
                viewMode === mode && styles.activeViewModeButtonText,
              ]}
            >
              {mode === 'list' ? 'List' : 'Calendar'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Period Selector */}
      <View style={styles.periodSelector}>
        {['week', 'month', 'all'].map((period) => (
          <TouchableOpacity
            key={period}
            style={[
              styles.periodButton,
              selectedPeriod === period && styles.activePeriodButton
            ]}
            onPress={() => setSelectedPeriod(period)}
          >
            <Text style={[
              styles.periodButtonText,
              selectedPeriod === period && styles.activePeriodButtonText
            ]}>
              {period.charAt(0).toUpperCase() + period.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {viewMode === 'list' ? (
        <Animated.View
          style={{
            flex: 1,
            opacity: listOpacity,
            transform: [{ translateY: listTranslateY }],
          }}
        >
          <FlatList
            data={attendanceRecords}
            renderItem={renderAttendanceItem}
            keyExtractor={(item, index) => `${item.id}-${index}`}
            style={styles.attendanceList}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="calendar-outline" size={64} color="#ccc" />
                <Text style={styles.emptyText}>No attendance records found</Text>
                <Text style={styles.emptySubtext}>
                  Your attendance history will appear here
                </Text>
              </View>
            }
          />
        </Animated.View>
      ) : (
        renderCalendar()
      )}
        </>
      )}

      {/* Manual Check-in/out Modal - Only for non-admin users */}
      {!isAdmin && (
      <Modal
        visible={showManualModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowManualModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Select Location for {currentSession ? 'Check Out' : 'Check In'}
              </Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowManualModal(false)}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <FlatList
              data={suggestedLocations}
              renderItem={renderLocationItem}
              keyExtractor={(item, index) => `${item.id}-${index}`}
              style={styles.locationList}
            />
          </View>
        </View>
      </Modal>
      )}

      {/* Break Tracking Modal - Only for non-admin users */}
      {!isAdmin && (
      <BreakTrackingModal
        visible={showBreakModal}
        onClose={() => setShowBreakModal(false)}
        onBreakStart={handleBreakStart}
        onBreakEnd={handleBreakEnd}
      />
      )}

      {/* Leave Request Modal - Only for non-admin users */}
      {!isAdmin && (
      <Modal
        visible={leaveModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setLeaveModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.leaveModalContent}>
            <Text style={styles.leaveModalTitle}>Request Leave</Text>
            <View style={styles.leaveField}>
              <Text style={styles.leaveLabel}>Type</Text>
              <View style={styles.leaveTypeRow}>
                {['Sick', 'Casual', 'Other'].map(type => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.leaveTypeButton,
                      leaveType === type && styles.leaveTypeButtonActive,
                    ]}
                    onPress={() => setLeaveType(type)}
                  >
                    <Text
                      style={[
                        styles.leaveTypeButtonText,
                        leaveType === type && styles.leaveTypeButtonTextActive,
                      ]}
                    >
                      {type}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.leaveField}>
              <Text style={styles.leaveLabel}>Start Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.leaveInput}
                value={leaveStartDate}
                onChangeText={setLeaveStartDate}
                placeholder="2025-12-01"
              />
            </View>

            <View style={styles.leaveField}>
              <Text style={styles.leaveLabel}>End Date (optional, YYYY-MM-DD)</Text>
              <TextInput
                style={styles.leaveInput}
                value={leaveEndDate}
                onChangeText={setLeaveEndDate}
                placeholder="2025-12-03"
              />
            </View>

            <View style={styles.leaveField}>
              <Text style={styles.leaveLabel}>Reason (optional)</Text>
              <TextInput
                style={[styles.leaveInput, styles.leaveReasonInput]}
                value={leaveReason}
                onChangeText={setLeaveReason}
                placeholder="Explain your leave" 
                multiline
              />
            </View>

            <View style={styles.leaveButtonsRow}>
              <TouchableOpacity
                style={[styles.leaveButton, styles.leaveCancelButton]}
                onPress={() => setLeaveModalVisible(false)}
                disabled={submittingLeave}
              >
                <Text style={styles.leaveCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.leaveButton, styles.leaveSubmitButton]}
                onPress={submitLeaveRequest}
                disabled={submittingLeave}
              >
                {submittingLeave ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.leaveSubmitText}>Submit</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      )}
      
      {/* Student ID Scanner Modal - Only for non-admin users */}
      {!isAdmin && (
        <StudentIdScannerModal
          visible={showStudentScanner}
          onClose={() => setShowStudentScanner(false)}
          onSuccess={(result) => {
            console.log('Student scan successful:', result);
            loadAttendanceData(); // Refresh attendance data
          }}
        />
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  adminMessageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#E8F5E8',
    borderRadius: 8,
  },
  adminMessageText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#2E7D32',
    fontWeight: '500',
  },
  adminContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  adminMessageCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    maxWidth: 350,
  },
  adminMessageTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 16,
    marginBottom: 12,
    textAlign: 'center',
  },
  adminMessageDescription: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  adminDashboardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#667eea',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  adminDashboardButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    backgroundColor: '#fff',
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
    marginRight: 8,
  },
  statusText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  statusTime: {
    fontSize: 14,
    color: '#666',
  },
  actionContainer: {
    padding: 20,
  },
  manualButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  checkInButton: {
    backgroundColor: '#4CAF50',
  },
  checkOutButton: {
    backgroundColor: '#FF5722',
  },
  manualButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 10,
  },
  leaveRequestButton: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#3f51b5',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  leaveRequestText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  scannerButton: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: '#9C27B0',
    borderRadius: 10,
  },
  scannerButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  viewModeSelector: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 10,
    marginBottom: 10,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 4,
  },
  viewModeButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeViewModeButton: {
    backgroundColor: '#667eea',
  },
  viewModeButtonText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  activeViewModeButtonText: {
    color: '#fff',
  },
  periodSelector: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 4,
  },
  periodButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  activePeriodButton: {
    backgroundColor: '#667eea',
  },
  periodButtonText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  activePeriodButtonText: {
    color: '#fff',
  },
  attendanceList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  attendanceItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  attendanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  attendanceDate: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  typeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  typeText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  attendanceDetails: {
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 12,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeItem: {
    flex: 1,
  },
  timeLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  timeValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  locationText: {
    fontSize: 12,
    color: '#999',
  },
  totalHours: {
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  hoursText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4CAF50',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
  },
  leaveModalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 20,
  },
  leaveModalTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333',
  },
  leaveField: {
    marginBottom: 12,
  },
  leaveLabel: {
    fontSize: 14,
    color: '#555',
    marginBottom: 4,
  },
  leaveInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: '#333',
    backgroundColor: '#fafafa',
  },
  leaveReasonInput: {
    height: 80,
    textAlignVertical: 'top',
  },
  leaveTypeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  leaveTypeButton: {
    flex: 1,
    paddingVertical: 8,
    marginHorizontal: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ccc',
    alignItems: 'center',
  },
  leaveTypeButtonActive: {
    backgroundColor: '#667eea',
    borderColor: '#667eea',
  },
  leaveTypeButtonText: {
    fontSize: 14,
    color: '#555',
  },
  leaveTypeButtonTextActive: {
    color: '#fff',
  },
  leaveButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  leaveButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  leaveCancelButton: {
    backgroundColor: '#eee',
  },
  leaveSubmitButton: {
    backgroundColor: '#667eea',
  },
  leaveCancelText: {
    color: '#333',
    fontSize: 14,
  },
  leaveSubmitText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  calendarContainer: {
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    overflow: 'hidden',
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  calendarTitleButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  calendarTitleChevron: {
    marginLeft: 6,
  },
  calendarTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  calendarWeekdays: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
    marginTop: 4,
  },
  calendarWeekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    color: '#777',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarCell: {
    width: '14.28%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 6,
    marginVertical: 2,
  },
  calendarCellSelected: {
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  calendarInk: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  calendarCellText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  calendarLegend: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 4,
  },
  legendText: {
    fontSize: 12,
    color: '#555',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  closeButton: {
    padding: 4,
  },
  locationList: {
    maxHeight: 300,
  },
  locationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  locationDetails: {
    marginLeft: 12,
    flex: 1,
  },
  locationName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  locationDistance: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  // Break tracking styles
  breakContainer: {
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  breakHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  breakTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginLeft: 10,
  },
  currentBreakCard: {
    backgroundColor: '#f8f9ff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 15,
  },
  currentBreakInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  currentBreakDetails: {
    marginLeft: 12,
    flex: 1,
  },
  currentBreakType: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  currentBreakTime: {
    fontSize: 14,
    color: '#666',
  },
  endBreakButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF5722',
    paddingVertical: 10,
    borderRadius: 8,
  },
  endBreakButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 6,
  },
  startBreakButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff3e0',
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FF9800',
  },
  startBreakButtonText: {
    color: '#FF9800',
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 6,
  },
  breaksSummary: {
    marginTop: 10,
  },
  breaksSummaryTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  breaksList: {
    marginTop: 5,
  },
  breakItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  breakItemInfo: {
    flex: 1,
  },
  breakItemType: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  breakItemTime: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  breakItemDuration: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '500',
  },
  moreBreaksText: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 5,
  },
});

export default AttendanceScreen;
