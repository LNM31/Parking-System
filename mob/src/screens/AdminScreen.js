import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, SafeAreaView, ScrollView, TextInput } from 'react-native';
import { apiFetch } from '../api';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

const AdminScreen = () => {
  const [loading, setLoading] = useState(false);
  const [reservations, setReservations] = useState([]);
  const [activeCars, setActiveCars] = useState([]);
  const [newCapacity, setNewCapacity] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [resData, carsData] = await Promise.all([
        apiFetch('/admin/reservations', { method: 'GET' }),
        apiFetch('/admin/cars-in-parking', { method: 'GET' })
      ]);
      setReservations(resData);
      setActiveCars(carsData);
    } catch (e) {
      console.log('Error fetching admin data:', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const handleUpdateCapacity = async () => {
    if (!newCapacity) return;
    try {
      await apiFetch(`/admin/parking-spots?total_spots=${newCapacity}`, { method: 'POST' });
      Alert.alert('Success', `Parking capacity updated to ${newCapacity}`);
      setNewCapacity('');
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to update capacity');
    }
  };

  const handleCompleteReservation = async (id) => {
    Alert.alert('Complete Reservation', 'Mark this reservation as COMPLETED?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: async () => {
          try {
            await apiFetch(`/admin/reservations/${id}/status`, {
              method: 'PUT',
              body: { status: 'COMPLETED' }
            });
            Alert.alert('Success', 'Reservation status updated');
            fetchData();
          } catch (e) {
            Alert.alert('Error', e.message || 'Update failed');
          }
        }
      }
    ]);
  };

  const renderReservation = (item) => (
    <View key={item.id} style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>Res #{item.id} - {item.user?.name || 'User'}</Text>
        <Text style={styles.statusBadge}>{item.status}</Text>
      </View>
      <Text style={styles.infoText}>Time: {new Date(item.start_time).toLocaleString()}</Text>
      
      {(item.status === 'PENDING' || item.status === 'ACTIVE') && (
        <TouchableOpacity style={styles.actionBtn} onPress={() => handleCompleteReservation(item.id)}>
          <Text style={styles.actionBtnText}>Mark Completed</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderActiveCar = (item) => (
    <View key={item.id} style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>Log #{item.id}</Text>
        <Text style={styles.statusBadge}>INSIDE</Text>
      </View>
      <Text style={styles.infoText}>Vehicle ID: {item.vehicle_id}</Text>
      <Text style={styles.infoText}>Entry Time: {new Date(item.entry_time).toLocaleString()}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#1C2A3A" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={styles.mainTitle}>Admin Dashboard</Text>
          
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Adjust Capacity</Text>
            <View style={styles.row}>
              <TextInput 
                style={styles.input}
                placeholder="New total spots"
                keyboardType="numeric"
                value={newCapacity}
                onChangeText={setNewCapacity}
              />
              <TouchableOpacity style={styles.updateBtn} onPress={handleUpdateCapacity}>
                <Text style={styles.updateBtnText}>Update</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Cars Currently Inside ({activeCars.length})</Text>
            {activeCars.length === 0 ? (
              <Text style={styles.emptyText}>No cars currently inside.</Text>
            ) : (
              activeCars.map(renderActiveCar)
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>All Reservations</Text>
            {reservations.length === 0 ? (
              <Text style={styles.emptyText}>No reservations found.</Text>
            ) : (
              reservations.map(renderReservation)
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 24, paddingBottom: 40 },
  mainTitle: { fontSize: 28, fontWeight: '700', color: '#1C2A3A', marginBottom: 24 },
  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#1C2A3A', marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  input: { flex: 1, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 16, height: 48, backgroundColor: '#FFF' },
  updateBtn: { backgroundColor: '#C9A25B', borderRadius: 12, paddingHorizontal: 20, height: 48, justifyContent: 'center' },
  updateBtnText: { color: '#FFF', fontWeight: '700' },
  card: { backgroundColor: '#FFF', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#F0F0F0' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#1C2A3A' },
  statusBadge: { fontSize: 12, fontWeight: '700', color: '#6B7280', backgroundColor: '#F3F4F6', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  infoText: { fontSize: 13, color: '#6B7280', marginBottom: 4 },
  actionBtn: { marginTop: 12, backgroundColor: '#1C2A3A', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  actionBtnText: { color: '#FFF', fontSize: 12, fontWeight: '600' },
  emptyText: { color: '#8E8E93', fontStyle: 'italic' }
});

export default AdminScreen;
