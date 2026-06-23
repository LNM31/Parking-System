import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, SafeAreaView, TouchableOpacity, Alert, Platform } from 'react-native';
import { getOwnReservations, cancelReservation } from '../api';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

const BookingsScreen = ({ navigation }) => {
  const [upcoming, setUpcoming] = useState([]);
  const [past, setPast] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('upcoming'); // 'upcoming' or 'past'

  const fetchBookings = async () => {
    try {
      setLoading(true);
      const data = await getOwnReservations();
      
      const up = data.filter(r => ['PENDING', 'ACTIVE', 'CHECKED_IN'].includes(r.status));
      const pa = data.filter(r => ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(r.status));
      
      // Sort upcoming by start_time ascending (soonest first)
      up.sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
      // Sort past by start_time descending (most recent first)
      pa.sort((a, b) => new Date(b.start_time) - new Date(a.start_time));
      
      setUpcoming(up);
      setPast(pa);
    } catch (e) {
      console.log('Error fetching bookings', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchBookings();
    }, [])
  );

  const handleCancel = (id) => {
    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to cancel this booking?')) {
        cancelReservation(id).then(() => {
          alert('Reservation cancelled');
          fetchBookings();
        }).catch(e => {
          alert(e.message || 'Failed to cancel');
        });
      }
    } else {
      Alert.alert('Cancel Reservation', 'Are you sure you want to cancel this booking?', [
        { text: 'No', style: 'cancel' },
        { text: 'Yes, Cancel', onPress: async () => {
            try {
              await cancelReservation(id);
              Alert.alert('Success', 'Reservation cancelled');
              fetchBookings();
            } catch (e) {
              Alert.alert('Error', e.message || 'Failed to cancel');
            }
          }
        }
      ]);
    }
  };

  const renderItem = ({ item }) => {
    const dStart = new Date(item.start_time);
    const dEnd = new Date(item.end_time);
    const month = dStart.toLocaleString('default', { month: 'short' }).toUpperCase();
    const day = dStart.getDate();
    const startTime = dStart.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const endTime = dEnd.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const isUpcoming = ['PENDING', 'ACTIVE', 'CHECKED_IN'].includes(item.status);

    let statusStyle = styles.paid; // Default to green
    if (item.status === 'CANCELLED' || item.status === 'NO_SHOW') {
      statusStyle = styles.cancelled;
    } else if (item.status === 'PENDING') {
      statusStyle = styles.pending;
    } else if (item.status === 'ACTIVE' || item.status === 'CHECKED_IN') {
      statusStyle = styles.active;
    }

    return (
      <View style={[styles.resCard, statusStyle.card]}>
        <View style={[styles.resDateBlock, statusStyle.dateBlock]}>
          <Text style={[styles.resMonth, statusStyle.text]}>{month}</Text>
          <Text style={[styles.resDay, statusStyle.textMain]}>{day}</Text>
        </View>
        <View style={styles.resInfo}>
          <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
            <Text style={[styles.resName, statusStyle.textMain]}>{item.name || 'Parking Spot'}</Text>
            <View style={[styles.resStatus, statusStyle.statusBadge]}>
              <Text style={[styles.resStatusText, statusStyle.text]}>{item.status}</Text>
            </View>
          </View>
          
          <Text style={styles.spotText}>Spot: {item.spot_id ? `#${item.spot_id}` : 'Auto-allocated'}</Text>
          
          <View style={styles.resDetail}>
            <Ionicons name="time" size={12} color={statusStyle.detailColor} />
            <Text style={[styles.resDetailText, { color: statusStyle.detailColor }]}>{startTime} - {endTime}</Text>
          </View>
          
          {isUpcoming && (item.status === 'PENDING' || item.status === 'ACTIVE') && (
            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.editBtn} onPress={() => navigation.navigate('BookTab', { editReservation: item })}>
                <Text style={styles.editBtnText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => handleCancel(item.id)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  };

  const listData = filter === 'upcoming' ? upcoming : past;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Bookings</Text>
        <View style={styles.tabs}>
          <TouchableOpacity 
            style={[styles.tabBtn, filter === 'upcoming' && styles.tabBtnActive]} 
            onPress={() => setFilter('upcoming')}
          >
            <Text style={[styles.tabText, filter === 'upcoming' && styles.tabTextActive]}>Upcoming</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tabBtn, filter === 'past' && styles.tabBtnActive]} 
            onPress={() => setFilter('past')}
          >
            <Text style={[styles.tabText, filter === 'past' && styles.tabTextActive]}>Past</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#C9A25B" />
        </View>
      ) : (
        <FlatList
          data={listData}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="document-text-outline" size={48} color="#8D949C" />
              <Text style={styles.emptyText}>No {filter} bookings found.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F1ED',
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: 20,
    paddingTop: 10,
    backgroundColor: '#FAFAFA',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1C2A3A',
    marginBottom: 16,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6,
  },
  tabBtnActive: {
    backgroundColor: '#FFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  tabTextActive: {
    color: '#1C2A3A',
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  resCard: {
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    borderWidth: 0.5,
  },
  resDateBlock: {
    minWidth: 46,
    textAlign: 'center',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    marginRight: 14,
  },
  resMonth: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  resDay: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 22,
  },
  resInfo: {
    flex: 1,
  },
  resName: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
    flex: 1,
  },
  spotText: {
    fontSize: 12,
    color: '#8D949C',
    marginBottom: 6,
  },
  resDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  resDetailText: {
    fontSize: 12,
    marginLeft: 4,
  },
  resStatus: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginLeft: 8,
  },
  resStatusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  editBtn: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: '#F3F4F6',
    marginRight: 8,
  },
  editBtnText: {
    color: '#4B5563',
    fontSize: 12,
    fontWeight: '600',
  },
  cancelBtn: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: '#FCE8E6',
  },
  cancelBtnText: {
    color: '#EA4335',
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    marginTop: 40,
  },
  emptyText: {
    marginTop: 10,
    color: '#8D949C',
    fontSize: 14,
  },
  paid: {
    card: { backgroundColor: '#edf7f1', borderColor: 'rgba(26,102,64,0.12)' },
    dateBlock: { backgroundColor: 'rgba(26,102,64,0.1)' },
    text: { color: '#1a6640' },
    textMain: { color: '#145233' },
    detailColor: 'rgba(26,102,64,0.7)',
    statusBadge: { backgroundColor: 'rgba(26,102,64,0.15)' },
  },
  cancelled: {
    card: { backgroundColor: '#FFF', borderColor: '#E5E7EB' },
    dateBlock: { backgroundColor: '#F3F4F6' },
    text: { color: '#6B7280' },
    textMain: { color: '#4B5563' },
    detailColor: '#9CA3AF',
    statusBadge: { backgroundColor: '#E5E7EB' },
  },
  pending: {
    card: { backgroundColor: '#fdf6e8', borderColor: 'rgba(166,124,61,0.2)' },
    dateBlock: { backgroundColor: 'rgba(166,124,61,0.12)' },
    text: { color: '#A67C3D' },
    textMain: { color: '#7a5200' },
    detailColor: 'rgba(122,82,0,0.7)',
    statusBadge: { backgroundColor: 'rgba(166,124,61,0.18)' },
  },
  active: {
    card: { backgroundColor: '#F0F9FF', borderColor: '#BAE6FD' },
    dateBlock: { backgroundColor: '#E0F2FE' },
    text: { color: '#0284C7' },
    textMain: { color: '#0369A1' },
    detailColor: '#38BDF8',
    statusBadge: { backgroundColor: '#BAE6FD' },
  }
});

export default BookingsScreen;
