import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, SafeAreaView } from 'react-native';
import { apiFetch } from '../api';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

const DashboardScreen = ({ navigation }) => {
  const [parkingStatus, setParkingStatus] = useState(null);
  const [activeReservations, setActiveReservations] = useState([]);
  const [pastReservations, setPastReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelingId, setCancelingId] = useState(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [status, active, past] = await Promise.all([
        apiFetch('/parking/status', { method: 'GET' }),
        apiFetch('/reservations/', { method: 'GET' }),
        apiFetch('/reservations/history', { method: 'GET' })
      ]);
      setParkingStatus(status);
      setActiveReservations(active);
      setPastReservations(past);
    } catch (e) {
      console.log('Error fetching dashboard data:', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const handleCancel = async (id) => {
    Alert.alert('Cancel Reservation', 'Are you sure you want to cancel this reservation?', [
      { text: 'No', style: 'cancel' },
      { text: 'Yes', onPress: async () => {
          try {
            setCancelingId(id);
            await apiFetch(`/reservations/${id}/cancel`, { method: 'PUT' });
            Alert.alert('Success', 'Reservation cancelled successfully');
            fetchData();
          } catch (e) {
            Alert.alert('Error', e.message || 'Failed to cancel reservation');
          } finally {
            setCancelingId(null);
          }
        }
      }
    ]);
  };

  const renderReservation = ({ item }) => {
    const isActive = item.status === 'PENDING' || item.status === 'ACTIVE';
    const statusColor = isActive ? '#34A853' : (item.status === 'CANCELLED' ? '#EA4335' : '#6B7280');
    
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Reservation #{item.id}</Text>
          <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>{item.status}</Text>
          </View>
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.infoText}>
            <Ionicons name="time-outline" size={14} color="#6B7280" /> Start: {new Date(item.start_time).toLocaleString()}
          </Text>
          {item.vehicle && (
            <Text style={styles.infoText}>
              <Ionicons name="car-outline" size={14} color="#6B7280" /> Car: {item.vehicle.plate_nr}
            </Text>
          )}
          {item.is_recurrent && (
             <Text style={styles.infoText}>
              <Ionicons name="repeat-outline" size={14} color="#6B7280" /> Recurrent
            </Text>
          )}
        </View>
        {isActive && (
          <View style={styles.cardFooter}>
            <TouchableOpacity 
              style={styles.cancelBtn} 
              onPress={() => handleCancel(item.id)}
              disabled={cancelingId === item.id}
            >
              {cancelingId === item.id ? (
                <ActivityIndicator size="small" color="#EA4335" />
              ) : (
                <Text style={styles.cancelBtnText}>Cancel</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      <Text style={styles.mainTitle}>Live Status</Text>
      {parkingStatus && (
        <View style={styles.statusCardsRow}>
          <View style={[styles.statusCard, { backgroundColor: '#E6F4EA' }]}>
            <Text style={styles.statusValue}>{parkingStatus.available_spots}</Text>
            <Text style={styles.statusLabel}>Available</Text>
          </View>
          <View style={[styles.statusCard, { backgroundColor: '#FCE8E6' }]}>
            <Text style={styles.statusValue}>{parkingStatus.occupied_spots + parkingStatus.blocked_spots}</Text>
            <Text style={styles.statusLabel}>Occupied</Text>
          </View>
          <View style={[styles.statusCard, { backgroundColor: '#F3F4F6' }]}>
            <Text style={styles.statusValue}>{parkingStatus.total_spots}</Text>
            <Text style={styles.statusLabel}>Total</Text>
          </View>
        </View>
      )}

      <View style={styles.actionRow}>
        <Text style={styles.mainTitle}>My Reservations</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('ReservationNew')}>
          <Ionicons name="add" size={20} color="#FFF" />
          <Text style={styles.addBtnText}>Book</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#C9A25B" />
        </View>
      ) : (
        <FlatList
          data={[...activeReservations, ...pastReservations]}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderReservation}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<Text style={styles.emptyText}>No reservations found.</Text>}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  headerContainer: { marginBottom: 20 },
  mainTitle: { fontSize: 20, fontWeight: '700', color: '#1C2A3A', marginBottom: 12 },
  statusCardsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  statusCard: { flex: 1, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginHorizontal: 4 },
  statusValue: { fontSize: 24, fontWeight: '700', color: '#1C2A3A', marginBottom: 4 },
  statusLabel: { fontSize: 12, color: '#6B7280', fontWeight: '500' },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  addBtn: { flexDirection: 'row', backgroundColor: '#C9A25B', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, alignItems: 'center' },
  addBtnText: { color: '#FFF', fontWeight: '600', marginLeft: 4 },
  card: { backgroundColor: '#FFF', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#F0F0F0', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#1C2A3A' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 10, fontWeight: '700' },
  cardBody: { marginBottom: 12 },
  infoText: { fontSize: 13, color: '#6B7280', marginBottom: 6 },
  cardFooter: { borderTopWidth: 1, borderTopColor: '#F0F0F0', paddingTop: 12, alignItems: 'flex-end' },
  cancelBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#FCE8E6' },
  cancelBtnText: { color: '#EA4335', fontSize: 13, fontWeight: '600' },
  emptyText: { textAlign: 'center', color: '#8E8E93', marginTop: 20 }
});

export default DashboardScreen;
