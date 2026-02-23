import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import breakService from '../../services/breakService';

const BreakTrackingModal = ({ visible, onClose, onBreakStart, onBreakEnd }) => {
  const [currentBreak, setCurrentBreak] = useState(null);
  const [breakTypes, setBreakTypes] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      loadBreakData();
    }
  }, [visible]);

  const loadBreakData = async () => {
    try {
      setLoading(true);
      const current = await breakService.getCurrentBreak();
      setCurrentBreak(current);
      const types = breakService.getBreakTypes();
      setBreakTypes(types);
    } catch (error) {
      console.error('Error loading break data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStartBreak = async (breakType) => {
    try {
      setLoading(true);
      const breakData = await breakService.startBreak(breakType.id);
      setCurrentBreak(breakData);
      onBreakStart && onBreakStart(breakData);
      Alert.alert('Break Started', `${breakType.name} break has started`);
    } catch (error) {
      Alert.alert('Error', 'Failed to start break');
    } finally {
      setLoading(false);
    }
  };

  const handleEndBreak = async () => {
    try {
      setLoading(true);
      const breakData = await breakService.endBreak();
      setCurrentBreak(null);
      onBreakEnd && onBreakEnd(breakData);
      Alert.alert('Break Ended', `Break duration: ${breakData.duration} minutes`);
    } catch (error) {
      Alert.alert('Error', 'Failed to end break');
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const calculateElapsedTime = (startTime) => {
    const start = new Date(startTime);
    const now = new Date();
    const diffMs = now - start;
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const hours = Math.floor(diffMinutes / 60);
    const minutes = diffMinutes % 60;
    return `${hours}h ${minutes}m`;
  };

  const renderBreakType = ({ item }) => (
    <TouchableOpacity
      style={[styles.breakTypeItem, { borderLeftColor: item.color }]}
      onPress={() => handleStartBreak(item)}
      disabled={loading || currentBreak}
    >
      <View style={styles.breakTypeInfo}>
        <Ionicons name={item.icon} size={24} color={item.color} />
        <View style={styles.breakTypeDetails}>
          <Text style={styles.breakTypeName}>{item.name}</Text>
          <Text style={styles.breakTypeDescription}>
            {item.id === 'lunch' ? 'Take your lunch break' :
             item.id === 'coffee' ? 'Grab a coffee' :
             item.id === 'personal' ? 'Personal time' :
             'Take a short break'}
          </Text>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#ccc" />
    </TouchableOpacity>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {currentBreak ? 'Current Break' : 'Start Break'}
            </Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
            >
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#667eea" />
              <Text style={styles.loadingText}>Processing...</Text>
            </View>
          ) : currentBreak ? (
            <View style={styles.currentBreakContainer}>
              <View style={styles.currentBreakInfo}>
                <Ionicons 
                  name={breakTypes.find(t => t.id === currentBreak.type)?.icon || 'pause'} 
                  size={48} 
                  color={breakTypes.find(t => t.id === currentBreak.type)?.color || '#FF9800'} 
                />
                <View style={styles.currentBreakDetails}>
                  <Text style={styles.currentBreakType}>
                    {breakTypes.find(t => t.id === currentBreak.type)?.name || 'General Break'}
                  </Text>
                  <Text style={styles.currentBreakTime}>
                    Started at {formatTime(currentBreak.startTime)}
                  </Text>
                  <Text style={styles.currentBreakDuration}>
                    Duration: {calculateElapsedTime(currentBreak.startTime)}
                  </Text>
                </View>
              </View>
              
              <TouchableOpacity
                style={styles.endBreakButton}
                onPress={handleEndBreak}
                disabled={loading}
              >
                <Ionicons name="stop" size={24} color="#fff" />
                <Text style={styles.endBreakButtonText}>End Break</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.breakTypesContainer}>
              <Text style={styles.breakTypesTitle}>Select Break Type</Text>
              <FlatList
                data={breakTypes}
                renderItem={renderBreakType}
                keyExtractor={(item, index) => `${item.id}-${index}`}
                style={styles.breakTypesList}
                showsVerticalScrollIndicator={false}
              />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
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
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  closeButton: {
    padding: 4,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  currentBreakContainer: {
    padding: 20,
  },
  currentBreakInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
  },
  currentBreakDetails: {
    marginLeft: 20,
    flex: 1,
  },
  currentBreakType: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  currentBreakTime: {
    fontSize: 16,
    color: '#666',
    marginBottom: 5,
  },
  currentBreakDuration: {
    fontSize: 18,
    fontWeight: '500',
    color: '#4CAF50',
  },
  endBreakButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF5722',
    paddingVertical: 16,
    borderRadius: 12,
  },
  endBreakButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 10,
  },
  breakTypesContainer: {
    padding: 20,
  },
  breakTypesTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 20,
  },
  breakTypesList: {
    maxHeight: 300,
  },
  breakTypeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    marginBottom: 12,
    backgroundColor: '#f8f9ff',
    borderRadius: 12,
    borderLeftWidth: 4,
  },
  breakTypeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  breakTypeDetails: {
    marginLeft: 15,
    flex: 1,
  },
  breakTypeName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 2,
  },
  breakTypeDescription: {
    fontSize: 14,
    color: '#666',
  },
});

export default BreakTrackingModal;
