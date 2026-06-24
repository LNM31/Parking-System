import React, { useState, useEffect, createElement, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, SafeAreaView, Switch, ScrollView, TextInput, Platform, Modal } from 'react-native';
import { apiFetch, getAvailableSpots, editReservation as editReservationApi } from '../api';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

const ReservationScreen = ({ route, navigation }) => {
  const editData = route.params?.editReservation;

  const [loading, setLoading] = useState(false);
  const [fetchingSpots, setFetchingSpots] = useState(false);
  
  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  
  const [availableSpots, setAvailableSpots] = useState([]);
  const [selectedSpot, setSelectedSpot] = useState(editData?.spot_id || null);
  
  const [startDate, setStartDate] = useState(editData ? new Date(editData.start_time) : new Date());
  const [endDate, setEndDate] = useState(editData ? new Date(editData.end_time) : new Date(Date.now() + 3600000));
  
  const [spotDropdownOpen, setSpotDropdownOpen] = useState(false);
  const [vehicleDropdownOpen, setVehicleDropdownOpen] = useState(false);
  
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  
  const [isRecurrent, setIsRecurrent] = useState(editData?.is_recurrent || false);
  const [name, setName] = useState(editData?.name || '');

  useFocusEffect(
    useCallback(() => {
      fetchVehicles();
    }, [])
  );

  useEffect(() => {
    if (editData) {
      setStartDate(new Date(editData.start_time));
      setEndDate(new Date(editData.end_time));
      setSelectedSpot(editData.spot_id);
      setIsRecurrent(editData.is_recurrent);
      setName(editData.name || '');
      if (vehicles.length > 0) {
        setSelectedVehicle(vehicles.find(v => v.id === editData.vehicle_id) || null);
      }
    } else {
      setStartDate(new Date());
      setEndDate(new Date(Date.now() + 3600000));
      setSelectedSpot(null);
      setIsRecurrent(false);
      setName('');
      setSelectedVehicle(null);
    }
  }, [editData, vehicles]);

  useEffect(() => {
    fetchSpots();
  }, [startDate, endDate]);

  const toLocalISOString = (date) => {
    const pad = (num) => num.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  };

  const fetchVehicles = async () => {
    try {
      const data = await apiFetch('/cars/', { method: 'GET' });
      setVehicles(data);
      if (editData?.vehicle_id) {
        setSelectedVehicle(data.find(v => v.id === editData.vehicle_id));
      }
    } catch (e) {
      console.log('Error fetching vehicles:', e);
    }
  };

  const fetchSpots = async () => {
    if (endDate <= startDate) return;
    setFetchingSpots(true);
    try {
      const spots = await getAvailableSpots(toLocalISOString(startDate), toLocalISOString(endDate));
      setAvailableSpots(spots);
      
      // If we had a spot selected but it's no longer available, deselect it (unless it's our own spot in edit mode)
      if (selectedSpot) {
        const isStillFree = spots.find(s => s.id === selectedSpot);
        if (!isStillFree && (!editData || editData.spot_id !== selectedSpot)) {
          setSelectedSpot(null);
        }
      }
    } catch (e) {
      console.log('Error fetching spots', e);
    } finally {
      setFetchingSpots(false);
    }
  };

  const handleStartChange = (event, selectedDate) => {
    setShowStartDatePicker(false);
    setShowStartTimePicker(false);
    if (selectedDate) setStartDate(selectedDate);
  };

  const handleEndChange = (event, selectedDate) => {
    setShowEndDatePicker(false);
    setShowEndTimePicker(false);
    if (selectedDate) setEndDate(selectedDate);
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      if (endDate <= startDate) {
        throw new Error("End time must be after start time");
      }
      
      const payload = {
        name: name || undefined,
        start_time: toLocalISOString(startDate),
        end_time: toLocalISOString(endDate),
        is_recurrent: isRecurrent,
        spot_id: selectedSpot || undefined,
      };
      
      if (selectedVehicle) {
        payload.vehicle_id = selectedVehicle.id;
      }

      if (editData) {
        await editReservationApi(editData.id, payload);
        if (Platform.OS === 'web') {
          alert('Reservation updated successfully!');
          navigation.navigate('BookingsTab');
        } else {
          Alert.alert('Success', 'Reservation updated successfully!', [
            { text: 'OK', onPress: () => navigation.navigate('BookingsTab') }
          ]);
        }
        // Clear params to reset form on next visit
        navigation.setParams({ editReservation: undefined });
      } else {
        await apiFetch('/reservations/', {
          method: 'POST',
          body: payload
        });
        if (Platform.OS === 'web') {
          alert('Reservation created successfully!');
          navigation.navigate('BookingsTab');
        } else {
          Alert.alert('Success', 'Reservation created successfully!', [
            { text: 'OK', onPress: () => navigation.navigate('BookingsTab') }
          ]);
        }
      }
    } catch (e) {
      if (Platform.OS === 'web') {
        alert(e.message || 'Failed to process reservation');
      } else {
        Alert.alert('Error', e.message || 'Failed to process reservation');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.headerTitle}>{editData ? 'Edit Reservation' : 'New Reservation'}</Text>
        <Text style={styles.headerSubtitle}>{editData ? 'Update your upcoming booking details.' : 'Book your parking spot in advance.'}</Text>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Location Name (Optional)</Text>
          <Text style={styles.helpText}>A custom name for your destination</Text>
          <View style={styles.inputWrap}>
            <Ionicons name="location-outline" size={20} color="#8D949C" />
            <TextInput
              style={styles.input}
              placeholder="e.g. Airport Terminal North"
              placeholderTextColor="#8D949C"
              value={name}
              onChangeText={setName}
            />
          </View>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Start Date & Time</Text>
          {Platform.OS === 'web' ? (
            <View style={styles.webInputWrap}>
              {createElement('input', {
                type: 'datetime-local',
                value: toLocalISOString(startDate).slice(0, 16),
                onChange: (e) => setStartDate(new Date(e.target.value)),
                style: { flex: 1, padding: 12, border: '1px solid #E5E7EB', borderRadius: 12, fontSize: 15 }
              })}
            </View>
          ) : (
            <View style={styles.dateTimeRow}>
              <TouchableOpacity style={styles.dateBtn} onPress={() => setShowStartDatePicker(true)}>
                <Ionicons name="calendar-outline" size={20} color="#1C2A3A" />
                <Text style={styles.dateBtnText}>{startDate.toLocaleDateString()}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.dateBtn} onPress={() => setShowStartTimePicker(true)}>
                <Ionicons name="time-outline" size={20} color="#1C2A3A" />
                <Text style={styles.dateBtnText}>
                  {startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>End Date & Time</Text>
          {Platform.OS === 'web' ? (
            <View style={styles.webInputWrap}>
              {createElement('input', {
                type: 'datetime-local',
                value: toLocalISOString(endDate).slice(0, 16),
                onChange: (e) => setEndDate(new Date(e.target.value)),
                style: { flex: 1, padding: 12, border: '1px solid #E5E7EB', borderRadius: 12, fontSize: 15 }
              })}
            </View>
          ) : (
            <View style={styles.dateTimeRow}>
              <TouchableOpacity style={styles.dateBtn} onPress={() => setShowEndDatePicker(true)}>
                <Ionicons name="calendar-outline" size={20} color="#1C2A3A" />
                <Text style={styles.dateBtnText}>{endDate.toLocaleDateString()}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.dateBtn} onPress={() => setShowEndTimePicker(true)}>
                <Ionicons name="time-outline" size={20} color="#1C2A3A" />
                <Text style={styles.dateBtnText}>
                  {endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {Platform.OS !== 'web' && showStartDatePicker && (
          <DateTimePicker value={startDate} mode="date" display="default" onChange={handleStartChange} minimumDate={new Date()} />
        )}
        {Platform.OS !== 'web' && showStartTimePicker && (
          <DateTimePicker value={startDate} mode="time" display="default" onChange={handleStartChange} />
        )}
        {Platform.OS !== 'web' && showEndDatePicker && (
          <DateTimePicker value={endDate} mode="date" display="default" onChange={handleEndChange} minimumDate={startDate} />
        )}
        {Platform.OS !== 'web' && showEndTimePicker && (
          <DateTimePicker value={endDate} mode="time" display="default" onChange={handleEndChange} />
        )}

        <View style={styles.formGroup}>
          <Text style={styles.label}>Select Parking Spot (Optional)</Text>
          <Text style={styles.helpText}>Leave empty to automatically allocate a free spot.</Text>
          
          {fetchingSpots ? (
            <ActivityIndicator size="small" color="#C9A25B" style={{ alignSelf: 'flex-start' }} />
          ) : (
            <TouchableOpacity style={styles.dropdownBtn} onPress={() => setSpotDropdownOpen(true)}>
              <Text style={styles.dropdownBtnText}>
                {selectedSpot ? `Spot #${selectedSpot}` : 'Auto-assign'}
              </Text>
              <Ionicons name="chevron-down" size={20} color="#8D949C" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Select Vehicle (Optional)</Text>
          <Text style={styles.helpText}>If left empty, we'll assign your default vehicle automatically.</Text>
          
          <TouchableOpacity style={styles.dropdownBtn} onPress={() => setVehicleDropdownOpen(true)}>
            <Text style={styles.dropdownBtnText}>
              {selectedVehicle ? selectedVehicle.plate_nr : 'Any'}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#8D949C" />
          </TouchableOpacity>
        </View>
        
        {!editData && (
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
        )}

      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
          {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.submitBtnText}>{editData ? 'Save Changes' : 'Confirm Booking'}</Text>}
        </TouchableOpacity>
      </View>

      {/* Spot Dropdown Modal */}
      <Modal visible={spotDropdownOpen} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} onPress={() => setSpotDropdownOpen(false)} activeOpacity={1}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Parking Spot</Text>
            <ScrollView style={styles.modalScroll}>
              <TouchableOpacity style={styles.modalOption} onPress={() => { setSelectedSpot(null); setSpotDropdownOpen(false); }}>
                <Text style={[styles.modalOptionText, !selectedSpot && styles.modalOptionTextActive]}>Auto-assign</Text>
                {!selectedSpot && <Ionicons name="checkmark" size={20} color="#C9A25B" />}
              </TouchableOpacity>
              
              {editData && editData.spot_id && !availableSpots.find(s => s.id === editData.spot_id) && (
                <TouchableOpacity style={styles.modalOption} onPress={() => { setSelectedSpot(editData.spot_id); setSpotDropdownOpen(false); }}>
                  <Text style={[styles.modalOptionText, selectedSpot === editData.spot_id && styles.modalOptionTextActive]}>Spot #{editData.spot_id} (Current)</Text>
                  {selectedSpot === editData.spot_id && <Ionicons name="checkmark" size={20} color="#C9A25B" />}
                </TouchableOpacity>
              )}

              {availableSpots.map(s => (
                <TouchableOpacity key={s.id} style={styles.modalOption} onPress={() => { setSelectedSpot(s.id); setSpotDropdownOpen(false); }}>
                  <Text style={[styles.modalOptionText, selectedSpot === s.id && styles.modalOptionTextActive]}>Spot #{s.id}</Text>
                  {selectedSpot === s.id && <Ionicons name="checkmark" size={20} color="#C9A25B" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Vehicle Dropdown Modal */}
      <Modal visible={vehicleDropdownOpen} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} onPress={() => setVehicleDropdownOpen(false)} activeOpacity={1}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Vehicle</Text>
            <ScrollView style={styles.modalScroll}>
              <TouchableOpacity style={styles.modalOption} onPress={() => { setSelectedVehicle(null); setVehicleDropdownOpen(false); }}>
                <Text style={[styles.modalOptionText, !selectedVehicle && styles.modalOptionTextActive]}>Any</Text>
                {!selectedVehicle && <Ionicons name="checkmark" size={20} color="#C9A25B" />}
              </TouchableOpacity>

              {vehicles.map(v => (
                <TouchableOpacity key={v.id} style={styles.modalOption} onPress={() => { setSelectedVehicle(v); setVehicleDropdownOpen(false); }}>
                  <Text style={[styles.modalOptionText, selectedVehicle?.id === v.id && styles.modalOptionTextActive]}>{v.plate_nr}</Text>
                  {selectedVehicle?.id === v.id && <Ionicons name="checkmark" size={20} color="#C9A25B" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  scrollContent: { padding: 24, paddingBottom: 40 },
  headerTitle: { fontSize: 24, fontWeight: '700', color: '#1C2A3A', marginBottom: 8 },
  headerSubtitle: { fontSize: 14, color: '#6B7280', marginBottom: 30 },
  formGroup: { marginBottom: 24 },
  label: { fontSize: 16, fontWeight: '600', color: '#1C2A3A', marginBottom: 8 },
  helpText: { fontSize: 13, color: '#6B7280', marginBottom: 12 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 14, height: 50 },
  input: { flex: 1, marginLeft: 10, fontSize: 15, color: '#1C2A3A' },
  webInputWrap: { flexDirection: 'row', width: '100%' },
  dateTimeRow: { flexDirection: 'row', gap: 12 },
  dateBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 14 },
  dateBtnText: { marginLeft: 8, fontSize: 15, color: '#1C2A3A', fontWeight: '500' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dropdownBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 14 },
  dropdownBtnText: { fontSize: 15, color: '#1C2A3A', fontWeight: '500' },
  footer: { padding: 24, backgroundColor: '#FAFAFA', borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  submitBtn: { backgroundColor: '#1C2A3A', borderRadius: 12, paddingVertical: 16, alignItems: 'center' },
  submitBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#FFF', width: '80%', maxHeight: '60%', borderRadius: 16, padding: 20, overflow: 'hidden' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1C2A3A', marginBottom: 16, textAlign: 'center' },
  modalScroll: { flexGrow: 0 },
  modalOption: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  modalOptionText: { fontSize: 16, color: '#4B5563' },
  modalOptionTextActive: { color: '#C9A25B', fontWeight: '600' }
});

export default ReservationScreen;
