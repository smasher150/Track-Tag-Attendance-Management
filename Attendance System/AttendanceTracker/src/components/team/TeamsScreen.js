import React, { useEffect, useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  Alert, 
  Switch, 
  ActivityIndicator, 
  TextInput,
  Modal,
  ScrollView,
  RefreshControl
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import teamService from '../../services/teamService';
import authService from '../../services/authService';
import offlineService from '../../services/offlineService';
import realtimeService from '../../services/realtimeService';

// Status indicator component
const StatusIndicator = ({ status, lastSeen }) => {
  const getStatusColor = () => {
    switch (status) {
      case 'checked_in': return '#4CAF50';
      case 'checked_out': return '#FF9800';
      case 'on_break': return '#2196F3';
      default: return '#9E9E9E';
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'checked_in': return 'Online';
      case 'checked_out': return 'Offline';
      case 'on_break': return 'Break';
      default: return 'Unknown';
    }
  };

  const formatLastSeen = () => {
    if (!lastSeen) return '';
    const diff = Date.now() - lastSeen;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
  };

  return (
    <View style={styles.statusContainer}>
      <View style={[styles.statusDot, { backgroundColor: getStatusColor() }]} />
      <Text style={styles.statusText}>{getStatusText()}</Text>
      {lastSeen && <Text style={styles.lastSeenText}>• {formatLastSeen()}</Text>}
    </View>
  );
};

const RoleBadge = ({ role }) => {
  const color = role === 'admin' ? '#9C27B0' : role === 'manager' ? '#FF9800' : '#667eea';
  return (
    <View style={[styles.roleBadge, { backgroundColor: color + '22', borderColor: color }]}>
      <Text style={[styles.roleText, { color: color }]}>{role}</Text>
    </View>
  );
};

// Offline status indicator
const OfflineIndicator = ({ isOnline, syncInProgress, queueLength }) => {
  if (isOnline && !syncInProgress && queueLength === 0) return null;

  return (
    <View style={styles.offlineIndicator}>
      <Ionicons 
        name={isOnline ? "cloud-upload" : "cloud-offline"} 
        size={16} 
        color={isOnline ? "#4CAF50" : "#FF5722"} 
      />
      <Text style={[styles.offlineText, { color: isOnline ? "#4CAF50" : "#FF5722" }]}>
        {!isOnline ? 'Offline' : syncInProgress ? 'Syncing...' : `${queueLength} pending`}
      </Text>
    </View>
  );
};

const TeamsScreen = ({ navigation }) => {
  const [members, setMembers] = useState([]);
  const [filteredMembers, setFilteredMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [teamStats, setTeamStats] = useState(null);
  const [attendanceData, setAttendanceData] = useState({});
  const [offlineStatus, setOfflineStatus] = useState({ isOnline: true, syncInProgress: false, queueLength: 0 });
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [bulkActionMode, setBulkActionMode] = useState(false);

  useEffect(() => {
    initializeData();
    setupOfflineListener();
    const unsubscribeRealtime = setupRealtimeListener();
    
    return () => {
      unsubscribeRealtime();
    };
  }, []);

  useEffect(() => {
    filterMembers();
  }, [members, searchQuery, selectedFilter]);

  const setupOfflineListener = () => {
    const unsubscribe = offlineService.addConnectivityListener((status) => {
      setOfflineStatus(offlineService.getOnlineStatus());
    });

    // Initial status
    setOfflineStatus(offlineService.getOnlineStatus());

    return unsubscribe;
  };

  const setupRealtimeListener = () => {
    // Listen for attendance changes
    const handleAttendanceChange = (event) => {
      console.log('Team screen - Attendance change detected:', event);
      
      // Refresh team data to update attendance status
      loadTeamData();
    };

    realtimeService.on('attendance-change', handleAttendanceChange);

    return () => {
      realtimeService.off('attendance-change', handleAttendanceChange);
    };
  };

  const initializeData = async () => {
    try {
      setLoading(true);
      await teamService.initialize();
      await offlineService.initialize();
      
      const user = await authService.getCurrentUser();
      setCurrentUser(user);
      
      await loadTeamData();
    } catch (error) {
      console.error('Error initializing team data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTeamData = async () => {
    try {
      const [membersData, statsData, attendanceSummary] = await Promise.all([
        teamService.getMembers(),
        teamService.getTeamStatistics(),
        teamService.getTeamAttendanceSummary()
      ]);

      setMembers(membersData);
      setTeamStats(statsData);
      
      // Convert attendance summary to lookup object
      const attendanceLookup = {};
      attendanceSummary.forEach(({ member, attendance }) => {
        attendanceLookup[member.id] = attendance;
      });
      setAttendanceData(attendanceLookup);
    } catch (error) {
      console.error('Error loading team data:', error);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadTeamData();
    setRefreshing(false);
  }, []);

  const filterMembers = () => {
    let filtered = members;

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(member => 
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query) ||
        member.department.toLowerCase().includes(query)
      );
    }

    // Apply status filter
    switch (selectedFilter) {
      case 'active':
        filtered = filtered.filter(member => member.isActive);
        break;
      case 'inactive':
        filtered = filtered.filter(member => !member.isActive);
        break;
      case 'online':
        filtered = filtered.filter(member => {
          const attendance = attendanceData[member.id];
          return attendance?.currentStatus === 'checked_in';
        });
        break;
      case 'managers':
        filtered = filtered.filter(member => member.role === 'manager' || member.role === 'admin');
        break;
    }

    setFilteredMembers(filtered);
  };

  const canManage = currentUser?.role === 'admin' || currentUser?.role === 'manager';

  const handleProfileClick = (member) => {
    navigation.navigate('MainTabs', { 
      screen: 'Reports',
      params: { teammate: member }
    });
  };

  const toggleActive = async (member) => {
    if (!canManage) return;
    try {
      const updated = await teamService.setMemberActive(member.id, !member.isActive);
      setMembers(prev => prev.map(m => (m.id === member.id ? updated : m)));
    } catch (error) {
      Alert.alert('Error', 'Failed to update member status');
    }
  };

  const changeRole = async (member) => {
    if (!canManage) return;
    
    Alert.alert(
      'Change Role',
      `Change ${member.name}'s role?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Employee', onPress: () => updateRole(member.id, 'employee') },
        { text: 'Manager', onPress: () => updateRole(member.id, 'manager') },
        { text: 'Admin', onPress: () => updateRole(member.id, 'admin') },
      ]
    );
  };

  const updateRole = async (memberId, role) => {
    try {
      const updated = await teamService.setMemberRole(memberId, role);
      setMembers(prev => prev.map(m => (m.id === memberId ? updated : m)));
    } catch (error) {
      Alert.alert('Error', 'Failed to update member role');
    }
  };

  const toggleMemberSelection = (memberId) => {
    setSelectedMembers(prev => 
      prev.includes(memberId) 
        ? prev.filter(id => id !== memberId)
        : [...prev, memberId]
    );
  };

  const handleBulkAction = (action) => {
    if (selectedMembers.length === 0) return;

    Alert.alert(
      'Bulk Action',
      `${action} ${selectedMembers.length} selected members?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Confirm', 
          onPress: () => executeBulkAction(action)
        }
      ]
    );
  };

  const executeBulkAction = async (action) => {
    try {
      let updates = {};
      switch (action) {
        case 'Activate':
          updates = { isActive: true };
          break;
        case 'Deactivate':
          updates = { isActive: false };
          break;
      }

      await teamService.bulkUpdateMembers(selectedMembers, updates);
      await loadTeamData();
      setSelectedMembers([]);
      setBulkActionMode(false);
    } catch (error) {
      Alert.alert('Error', 'Failed to perform bulk action');
    }
  };

  const renderMemberItem = ({ item }) => {
    const attendance = attendanceData[item.id];
    const isSelected = selectedMembers.includes(item.id);

    return (
      <TouchableOpacity 
        style={[styles.card, isSelected && styles.selectedCard]}
        onPress={() => bulkActionMode ? toggleMemberSelection(item.id) : null}
        onLongPress={() => {
          if (canManage) {
            setBulkActionMode(true);
            toggleMemberSelection(item.id);
          }
        }}
      >
        {bulkActionMode && (
          <View style={styles.selectionIndicator}>
            <Ionicons 
              name={isSelected ? "checkmark-circle" : "ellipse-outline"} 
              size={24} 
              color={isSelected ? "#4CAF50" : "#ccc"} 
            />
          </View>
        )}
        
        <View style={styles.left}>
          <TouchableOpacity 
            style={styles.profileClickableArea}
            onPress={() => handleProfileClick(item)}
            disabled={bulkActionMode}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{item.name.charAt(0)}</Text>
              {attendance && (
                <View style={[
                  styles.statusIndicator, 
                  { backgroundColor: attendance.currentStatus === 'checked_in' ? '#4CAF50' : '#FF9800' }
                ]} />
              )}
            </View>
            <View style={styles.info}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.email}>{item.email}</Text>
              <Text style={styles.department}>{item.department}</Text>
              <View style={styles.badgesRow}>
                <RoleBadge role={item.role} />
                {attendance && (
                  <StatusIndicator 
                    status={attendance.currentStatus} 
                    lastSeen={item.lastSeen}
                  />
                )}
              </View>
              {attendance && (
                <View style={styles.attendanceInfo}>
                  <Text style={styles.attendanceText}>
                    {`${attendance.weeklyStats.daysWorked}d • ${attendance.weeklyStats.totalHours}h this week`}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        </View>
        
        {!bulkActionMode && (
          <View style={styles.right}>
            <View style={styles.row}>
              <Text style={styles.label}>Active</Text>
              <Switch 
                value={!!item.isActive} 
                onValueChange={() => toggleActive(item)} 
                disabled={!canManage} 
              />
            </View>
            <TouchableOpacity 
              style={styles.actionBtn} 
              onPress={() => changeRole(item)} 
              disabled={!canManage}
            >
              <Ionicons name="shield-checkmark" size={18} color="#667eea" />
              <Text style={styles.actionText}>
                {canManage ? 'Change Role' : 'View Only'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerTop}>
        <Text style={styles.title}>Team Management</Text>
        <OfflineIndicator {...offlineStatus} />
      </View>
      
      {teamStats && (
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{teamStats.totalMembers}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: '#4CAF50' }]}>
              {teamStats.attendanceOverview.checkedIn}
            </Text>
            <Text style={styles.statLabel}>Online</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: '#FF9800' }]}>
              {teamStats.attendanceOverview.checkedOut}
            </Text>
            <Text style={styles.statLabel}>Offline</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {`${teamStats.attendanceOverview.averageWorkingHours}h`}
            </Text>
            <Text style={styles.statLabel}>Avg Hours</Text>
          </View>
        </View>
      )}

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search members..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        <TouchableOpacity 
          style={styles.filterBtn}
          onPress={() => setShowFilters(!showFilters)}
        >
          <Ionicons name="filter" size={20} color="#667eea" />
        </TouchableOpacity>
      </View>

      {showFilters && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtersContainer}>
          {['all', 'active', 'inactive', 'online', 'managers'].map(filter => (
            <TouchableOpacity
              key={filter}
              style={[styles.filterChip, selectedFilter === filter && styles.activeFilterChip]}
              onPress={() => setSelectedFilter(filter)}
            >
              <Text style={[
                styles.filterText, 
                selectedFilter === filter && styles.activeFilterText
              ]}>
                {filter.charAt(0).toUpperCase() + filter.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {bulkActionMode && (
        <View style={styles.bulkActionsContainer}>
          <Text style={styles.bulkActionText}>
            {selectedMembers.length} selected
          </Text>
          <View style={styles.bulkActions}>
            <TouchableOpacity 
              style={styles.bulkActionBtn}
              onPress={() => handleBulkAction('Activate')}
            >
              <Text style={styles.bulkActionBtnText}>Activate</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.bulkActionBtn}
              onPress={() => handleBulkAction('Deactivate')}
            >
              <Text style={styles.bulkActionBtnText}>Deactivate</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.bulkActionBtn, styles.cancelBtn]}
              onPress={() => {
                setBulkActionMode(false);
                setSelectedMembers([]);
              }}
            >
              <Text style={[styles.bulkActionBtnText, styles.cancelBtnText]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Loading team data...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredMembers}
        keyExtractor={(item, index) => `${item.id}-${index}`}
        renderItem={renderMemberItem}
        ListHeaderComponent={renderHeader}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        contentContainerStyle={{ paddingBottom: 20 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  loading: { 
    flex: 1, 
    alignItems: 'center', 
    justifyContent: 'center',
    backgroundColor: '#f5f5f5'
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
    fontWeight: '500'
  },
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 20,
    marginBottom: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  offlineIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#f0f0f0',
  },
  offlineText: {
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
    paddingVertical: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
  },
  filterBtn: {
    padding: 8,
  },
  filtersContainer: {
    marginBottom: 16,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 8,
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
  },
  activeFilterChip: {
    backgroundColor: '#667eea',
  },
  filterText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  activeFilterText: {
    color: '#fff',
  },
  bulkActionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#e3f2fd',
    borderRadius: 8,
    marginTop: 12,
  },
  bulkActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1976d2',
  },
  bulkActions: {
    flexDirection: 'row',
  },
  bulkActionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 8,
    backgroundColor: '#1976d2',
    borderRadius: 6,
  },
  cancelBtn: {
    backgroundColor: '#666',
  },
  bulkActionBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  cancelBtnText: {
    color: '#fff',
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  selectedCard: {
    borderWidth: 2,
    borderColor: '#4CAF50',
    backgroundColor: '#f1f8e9',
  },
  selectionIndicator: {
    marginRight: 12,
    justifyContent: 'center',
  },
  left: { 
    flexDirection: 'row', 
    alignItems: 'flex-start', 
    flex: 1 
  },
  profileClickableArea: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  avatar: {
    width: 48, 
    height: 48, 
    borderRadius: 24, 
    backgroundColor: '#e8ebff',
    alignItems: 'center', 
    justifyContent: 'center', 
    marginRight: 12,
    position: 'relative',
  },
  avatarText: { 
    color: '#667eea', 
    fontWeight: 'bold', 
    fontSize: 18 
  },
  statusIndicator: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#fff',
  },
  info: { flex: 1 },
  name: { 
    fontSize: 16, 
    fontWeight: '600', 
    color: '#333',
    marginBottom: 2,
  },
  email: { 
    fontSize: 13, 
    color: '#666', 
    marginBottom: 2,
  },
  department: { 
    fontSize: 12, 
    color: '#999', 
    marginBottom: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  roleBadge: { 
    alignSelf: 'flex-start', 
    paddingHorizontal: 8, 
    paddingVertical: 3, 
    borderRadius: 6, 
    borderWidth: 1,
    marginRight: 8,
  },
  roleText: { 
    fontSize: 11, 
    fontWeight: '600' 
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#666',
  },
  lastSeenText: {
    fontSize: 10,
    color: '#999',
    marginLeft: 4,
  },
  attendanceInfo: {
    marginTop: 4,
  },
  attendanceText: {
    fontSize: 11,
    color: '#4CAF50',
    fontWeight: '500',
  },
  right: { 
    alignItems: 'flex-end', 
    justifyContent: 'space-between',
    minWidth: 120,
  },
  row: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginBottom: 12,
  },
  label: { 
    fontSize: 12, 
    color: '#666', 
    marginRight: 8,
    fontWeight: '500',
  },
  actionBtn: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingVertical: 8, 
    paddingHorizontal: 12, 
    borderRadius: 8, 
    backgroundColor: '#f4f6ff',
    borderWidth: 1,
    borderColor: '#e0e6ff',
  },
  actionText: { 
    marginLeft: 6, 
    color: '#667eea', 
    fontWeight: '600', 
    fontSize: 11,
  },
});

export default TeamsScreen;


