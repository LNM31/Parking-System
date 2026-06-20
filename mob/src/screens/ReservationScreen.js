import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, SafeAreaView, Switch, ScrollView } from 'react-native';
import { apiFetch } from '../api';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';

const ReservationScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(false);
  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [isRecurrent, setIsRecurrent] = useState(false);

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

  const handleDateChange = (event, selectedDate) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setDate(selectedDate);
    }
  };

  const handleTimeChange = (event, selectedTime) => {
    setShowTimePicker(false);
    if (selectedTime) {
      setDate(selectedTime);
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      // payload
      const payload = {
        start_time: date.toISOString(),
        is_recurrent: isRecurrent,
      };
      if (selectedVehicle) {
        payload.vehicle_id = selectedVehicle.id;
      }

      await apiFetch('/reservations/', {
        method: 'POST',
        body: payload
      });

      Alert.alert('Success', 'Reservation created successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to create reservation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.headerTitle}>New Reservation</Text>
        <Text style={styles.headerSubtitle}>Book your parking spot in advance.</Text>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Date & Time</Text>
          <View style={styles.dateTimeRow}>
            <TouchableOpacity style={styles.dateBtn} onPress={() => setShowDatePicker(true)}>
              <Ionicons name="calendar-outline" size={20} color="#1C2A3A" />
              <Text style={styles.dateBtnText}>{date.toLocaleDateString()}</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.dateBtn} onPress={() => setShowTimePicker(true)}>
              <Ionicons name="time-outline" size={20} color="#1C2A3A" />
              <Text style={styles.dateBtnText}>
                {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {showDatePicker && (
          <DateTimePicker
            value={date}
            mode="date"
            display="default"
            onChange={handleDateChange}
            minimumDate={new Date()}
          />
        )}

        {showTimePicker && (
          <DateTimePicker
            value={date}
            mode="time"
            display="default"
            onChange={handleTimeChange}
          />
        )}

        <View style={styles.formGroup}>
          <View style={styles.switchRow}>
            <View>
              <Text style={styles.label}>Recurrent Reservation</Text>
              <Text style={styles.helpText}>Automatically renew this reservation</Text>
            </View>
            <Switch
              value={isRecurrent}
              onValueChange={setIsRecurrent}
              trackColor={{ false: '#D1D5DB', true: '#C9A25B' }}
              thumbColor={'#FFF'}
            />
          </View>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Select Vehicle (Optional)</Text>
          <Text style={styles.helpText}>If left empty, we'll assign your default vehicle automatically.</Text>
          
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.vehiclesScroll}>
            <TouchableOpacity 
              style={[styles.vehicleChip, !selectedVehicle && styles.vehicleChipSelected]}
              onPress={() => setSelectedVehicle(null)}
            >
              <Text style={[styles.vehicleChipText, !selectedVehicle && styles.vehicleChipTextSelected]}>Any</Text>
            </TouchableOpacity>
            
            {vehicles.map(v => (
              <TouchableOpacity 
                key={v.id}
                style={[styles.vehicleChip, selectedVehicle?.id === v.id && styles.vehicleChipSelected]}
                onPress={() => setSelectedVehicle(v)}
              >
                <Text style={[styles.vehicleChipText, selectedVehicle?.id === v.id && styles.vehicleChipTextSelected]}>
                  {v.plate_nr}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
          {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.submitBtnText}>Confirm Booking</Text>}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  scrollContent: { padding: 24 },
  headerTitle: { fontSize: 24, fontWeight: '700', color: '#1C2A3A', marginBottom: 8 },
  headerSubtitle: { fontSize: 14, color: '#6B7280', marginBottom: 30 },
  formGroup: { marginBottom: 24 },
  label: { fontSize: 16, fontWeight: '600', color: '#1C2A3A', marginBottom: 8 },
  helpText: { fontSize: 13, color: '#6B7280', marginBottom: 12 },
  dateTimeRow: { flexDirection: 'row', gap: 12 },
  dateBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 14 },
  dateBtnText: { marginLeft: 8, fontSize: 15, color: '#1C2A3A', fontWeight: '500' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  vehiclesScroll: { flexDirection: 'row', marginTop: 8 },
  vehicleChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: '#F3F4F6', marginRight: 12, borderWidth: 1, borderColor: 'transparent' },
  vehicleChipSelected: { backgroundColor: '#C9A25B', borderColor: '#C9A25B' },
  vehicleChipText: { fontSize: 14, fontWeight: '600', color: '#4B5563' },
  vehicleChipTextSelected: { color: '#FFF' },
  footer: { padding: 24, backgroundColor: '#FAFAFA', borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  submitBtn: { backgroundColor: '#1C2A3A', borderRadius: 12, paddingVertical: 16, alignItems: 'center' },
  submitBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' }
});

export default ReservationScreen;
