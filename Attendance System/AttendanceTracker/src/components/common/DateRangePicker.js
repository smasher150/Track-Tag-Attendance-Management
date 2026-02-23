import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ScrollView,
  Alert,
  Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

const DateRangePicker = ({ 
  visible, 
  onClose, 
  onApply, 
  initialStartDate, 
  initialEndDate,
  title = 'Select Date Range'
}) => {
  const [startDate, setStartDate] = useState(initialStartDate || new Date());
  const [endDate, setEndDate] = useState(initialEndDate || new Date());
  const [selectedPreset, setSelectedPreset] = useState('custom');

  const presets = [
    { id: 'today', label: 'Today', getRange: () => {
      const today = new Date();
      return { start: today, end: today };
    }},
    { id: 'yesterday', label: 'Yesterday', getRange: () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      return { start: yesterday, end: yesterday };
    }},
    { id: 'thisWeek', label: 'This Week', getRange: () => {
      const today = new Date();
      const day = today.getDay();
      const diffToMonday = day === 0 ? -6 : 1 - day;
      const monday = new Date(today);
      monday.setDate(monday.getDate() + diffToMonday);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      return { start: monday, end: sunday };
    }},
    { id: 'lastWeek', label: 'Last Week', getRange: () => {
      const today = new Date();
      const day = today.getDay();
      const diffToMonday = day === 0 ? -6 : 1 - day;
      const monday = new Date(today);
      monday.setDate(monday.getDate() + diffToMonday - 7);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      return { start: monday, end: sunday };
    }},
    { id: 'thisMonth', label: 'This Month', getRange: () => {
      const today = new Date();
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      return { start: firstDay, end: lastDay };
    }},
    { id: 'lastMonth', label: 'Last Month', getRange: () => {
      const today = new Date();
      const firstDay = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastDay = new Date(today.getFullYear(), today.getMonth(), 0);
      return { start: firstDay, end: lastDay };
    }},
    { id: 'thisQuarter', label: 'This Quarter', getRange: () => {
      const today = new Date();
      const quarter = Math.floor(today.getMonth() / 3);
      const firstDay = new Date(today.getFullYear(), quarter * 3, 1);
      const lastDay = new Date(today.getFullYear(), quarter * 3 + 3, 0);
      return { start: firstDay, end: lastDay };
    }},
    { id: 'thisYear', label: 'This Year', getRange: () => {
      const today = new Date();
      const firstDay = new Date(today.getFullYear(), 0, 1);
      const lastDay = new Date(today.getFullYear(), 11, 31);
      return { start: firstDay, end: lastDay };
    }},
    { id: 'last30Days', label: 'Last 30 Days', getRange: () => {
      const today = new Date();
      const start = new Date(today);
      start.setDate(start.getDate() - 30);
      return { start, end: today };
    }},
    { id: 'last90Days', label: 'Last 90 Days', getRange: () => {
      const today = new Date();
      const start = new Date(today);
      start.setDate(start.getDate() - 90);
      return { start, end: today };
    }},
  ];

  const handlePresetSelect = (preset) => {
    setSelectedPreset(preset.id);
    const range = preset.getRange();
    setStartDate(range.start);
    setEndDate(range.end);
  };

  const handleApply = () => {
    if (startDate > endDate) {
      Alert.alert('Invalid Date Range', 'Start date cannot be after end date');
      return;
    }
    onApply(startDate, endDate);
    onClose();
  };

  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const renderCalendar = (date, setDate, title) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }

    const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return (
      <View style={styles.calendarContainer}>
        <Text style={styles.calendarTitle}>{title}</Text>
        <View style={styles.calendarHeader}>
          <TouchableOpacity
            style={styles.calendarNavButton}
            onPress={() => {
              const newDate = new Date(date);
              newDate.setMonth(newDate.getMonth() - 1);
              setDate(newDate);
            }}
          >
            <Ionicons name="chevron-back" size={20} color="#667eea" />
          </TouchableOpacity>
          <Text style={styles.calendarMonthYear}>
            {date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </Text>
          <TouchableOpacity
            style={styles.calendarNavButton}
            onPress={() => {
              const newDate = new Date(date);
              newDate.setMonth(newDate.getMonth() + 1);
              setDate(newDate);
            }}
          >
            <Ionicons name="chevron-forward" size={20} color="#667eea" />
          </TouchableOpacity>
        </View>

        <View style={styles.weekDays}>
          {weekDays.map(day => (
            <Text key={day} style={styles.weekDay}>{day}</Text>
          ))}
        </View>

        <View style={styles.daysGrid}>
          {days.map((day, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.dayButton,
                day && styles.dayButtonActive,
                day === date.getDate() && styles.selectedDay
              ]}
              onPress={() => {
                if (day) {
                  const newDate = new Date(date);
                  newDate.setDate(day);
                  setDate(newDate);
                }
              }}
              disabled={!day}
            >
              <Text style={[
                styles.dayText,
                !day && styles.dayTextEmpty,
                day === date.getDate() && styles.selectedDayText
              ]}>
                {day || ''}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: '#ffffff' }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color="#333333" />
          </TouchableOpacity>
          <Text style={[styles.title, { color: '#333333' }]}>{title}</Text>
          <TouchableOpacity onPress={handleApply}>
            <Text style={styles.applyButton}>Apply</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content}>
          {/* Presets */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: '#333333' }]}>Quick Select</Text>
            <View style={styles.presetsGrid}>
              {presets.map(preset => (
                <TouchableOpacity
                  key={preset.id}
                  style={[
                    styles.presetButton,
                    selectedPreset === preset.id && styles.presetButtonSelected,
                    { backgroundColor: selectedPreset === preset.id ? '#667eea' : '#f8f9fa' }
                  ]}
                  onPress={() => handlePresetSelect(preset)}
                >
                  <Text style={[
                    styles.presetText,
                    selectedPreset === preset.id && styles.presetTextSelected,
                    { color: selectedPreset === preset.id ? '#fff' : '#333333' }
                  ]}>
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Custom Date Selection */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: '#333333' }]}>Custom Range</Text>
            
            <View style={styles.dateDisplay}>
              <View style={styles.dateDisplayItem}>
                <Text style={styles.dateDisplayLabel}>Start Date</Text>
                <Text style={[styles.dateDisplayValue, { color: '#667eea' }]}>
                  {formatDate(startDate)}
                </Text>
              </View>
              <View style={styles.dateDisplayItem}>
                <Text style={styles.dateDisplayLabel}>End Date</Text>
                <Text style={[styles.dateDisplayValue, { color: '#667eea' }]}>
                  {formatDate(endDate)}
                </Text>
              </View>
            </View>

            {renderCalendar(startDate, setStartDate, 'Select Start Date')}
            {renderCalendar(endDate, setEndDate, 'Select End Date')}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  applyButton: {
    fontSize: 16,
    fontWeight: '600',
    color: '#667eea',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 15,
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  presetButton: {
    width: '48%',
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
    alignItems: 'center',
  },
  presetButtonSelected: {
    backgroundColor: '#667eea',
  },
  presetText: {
    fontSize: 14,
    fontWeight: '500',
  },
  presetTextSelected: {
    color: '#fff',
  },
  dateDisplay: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  dateDisplayItem: {
    flex: 1,
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    marginHorizontal: 5,
  },
  dateDisplayLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
  },
  dateDisplayValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  calendarContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  calendarTitle: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 15,
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  calendarNavButton: {
    padding: 5,
  },
  calendarMonthYear: {
    fontSize: 16,
    fontWeight: '600',
  },
  weekDays: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 10,
  },
  weekDay: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    width: 40,
    textAlign: 'center',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
  },
  dayButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
    marginVertical: 2,
  },
  dayButtonActive: {
    backgroundColor: '#f8f9fa',
  },
  selectedDay: {
    backgroundColor: '#667eea',
  },
  dayText: {
    fontSize: 14,
    color: '#333',
  },
  dayTextEmpty: {
    color: 'transparent',
  },
  selectedDayText: {
    color: '#fff',
    fontWeight: '600',
  },
});

export default DateRangePicker;
