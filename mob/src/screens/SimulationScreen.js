import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, SafeAreaView, ScrollView } from 'react-native';
import { apiFetch } from '../api';
import { Ionicons } from '@expo/vector-icons';

const SimulationScreen = () => {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeSessions, setActiveSessions] = useState({}); // mapped by vehicle id

  useEffect(() => {
    fetchVehicles();
  }, []);

  const fetchVehicles = async () => {
    try {
      const data = await apiFetch('/cars/', { method: 'GET' });
      setVehicles(data);
    } catch (e) {
      console.log('Error fetching vehicles:', e);
    }
  };

  const handleEntry = async (vehicleId) => {
    setLoading(true);
    try {
      // Assuming backend returns the created access log
      const res = await apiFetch('/access/entry', {
        method: 'POST',
        body: { vehicle_id: vehicleId }
      });
      // Store log id
      setActiveSessions(prev => ({
        ...prev,
        [vehicleId]: { log_id: res.id || res.log_id, state: 'INSIDE' }
      }));
      Alert.alert('Barrier Opened', 'Vehicle has entered the parking lot.');
    } catch (e) {
      Alert.alert('Entry Failed', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleExit = async (vehicleId, logId) => {
    if (!logId) {
      Alert.alert('Error', 'No active log ID found for this session.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch(`/access/exit/${logId}`, { method: 'POST' });
      setActiveSessions(prev => ({
        ...prev,
        [vehicleId]: { log_id: logId, state: 'AWAITING_PAYMENT', amount_paid: res.amount_paid }
      }));
      Alert.alert('Exit Logged', `Total cost: $${res.amount_paid || 0}. Please pay to complete.`);
    } catch (e) {
      Alert.alert('Exit Failed', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePay = async (vehicleId, logId) => {
    if (!logId) {
      Alert.alert('Error', 'No log ID found for payment.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch(`/access/${logId}/pay`, { method: 'POST' });
      Alert.alert('Payment Successful', res.message || 'Thank you!');
      // Clear session
      const newSessions = { ...activeSessions };
      delete newSessions[vehicleId];
      setActiveSessions(newSessions);
    } catch (e) {
      Alert.alert('Payment Failed', e.message);
    } finally {
      setLoading(false);
    }
  };

  const renderVehicleControl = (v) => {
    const session = activeSessions[v.id];

    return (
      <View key={v.id} style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="car-sport" size={24} color="#1C2A3A" />
          <Text style={styles.plate}>{v.plate_nr}</Text>
        </View>

        {!session && (
          <TouchableOpacity 
            style={[styles.btn, styles.entryBtn]} 
            onPress={() => handleEntry(v.id)}
            disabled={loading}
          >
            <Text style={styles.btnText}>Simulate Entry</Text>
            <Ionicons name="arrow-forward-circle" size={20} color="#FFF" style={styles.btnIcon} />
          </TouchableOpacity>
        )}

        {session?.state === 'INSIDE' && (
          <TouchableOpacity 
            style={[styles.btn, styles.exitBtn]} 
            onPress={() => handleExit(v.id, session.log_id)}
            disabled={loading}
          >
            <Text style={styles.btnText}>Simulate Exit</Text>
            <Ionicons name="exit-outline" size={20} color="#FFF" style={styles.btnIcon} />
          </TouchableOpacity>
        )}

        {session?.state === 'AWAITING_PAYMENT' && (
          <View style={styles.paymentSection}>
            <Text style={styles.amountText}>Due: ${session.amount_paid}</Text>
            <TouchableOpacity 
              style={[styles.btn, styles.payBtn]} 
              onPress={() => handlePay(v.id, session.log_id)}
              disabled={loading}
            >
              <Text style={styles.btnText}>Mock Payment</Text>
              <Ionicons name="card-outline" size={20} color="#FFF" style={styles.btnIcon} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.mainTitle}>Access Simulator</Text>
        <Text style={styles.subtitle}>Test physical barrier entry, exit, and payment flows for your vehicles.</Text>

        {vehicles.map(renderVehicleControl)}
        
        {vehicles.length === 0 && (
          <Text style={styles.emptyText}>You need to add a vehicle first to use the simulator.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  scrollContent: { padding: 24, paddingBottom: 40 },
  mainTitle: { fontSize: 24, fontWeight: '700', color: '#1C2A3A', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#6B7280', marginBottom: 24 },
  card: { backgroundColor: '#FFF', borderRadius: 16, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#F0F0F0', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  plate: { fontSize: 20, fontWeight: '700', color: '#1C2A3A', marginLeft: 12 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 12 },
  entryBtn: { backgroundColor: '#34A853' },
  exitBtn: { backgroundColor: '#EA4335' },
  payBtn: { backgroundColor: '#C9A25B', flex: 1, marginLeft: 16 },
  btnText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  btnIcon: { marginLeft: 8 },
  paymentSection: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  amountText: { fontSize: 18, fontWeight: '700', color: '#1C2A3A' },
  emptyText: { textAlign: 'center', color: '#8E8E93', marginTop: 20 }
});

export default SimulationScreen;
