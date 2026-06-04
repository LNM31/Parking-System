import React, { useState, useContext } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { apiFetch } from '../api';
import { AuthContext } from '../AuthContext';

const CarDetailScreen = ({ route, navigation }) => {
  const { userInfo } = useContext(AuthContext);
  const car = route.params?.car || null;
  const isEditing = !!car;

  const [plateNr, setPlateNr] = useState(car ? car.plate_nr : '');
  const [mark, setMark] = useState(car ? car.mark : '');
  const [parkingSpot, setParkingSpot] = useState(car && car.parking_spot !== null ? String(car.parking_spot) : '');
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!plateNr || !mark) {
      Alert.alert('Error', 'Plate Number and Mark are required.');
      return;
    }

    const payload = {
      plate_nr: plateNr,
      mark: mark,
      parking_spot: parkingSpot ? parseInt(parkingSpot, 10) : null
    };

    try {
      setLoading(true);
      if (isEditing) {
        await apiFetch(`/cars/${car.id}`, {
          method: 'PUT',
          body: payload
        });
      } else {
        await apiFetch('/cars/', {
          method: 'POST',
          body: payload
        });
      }
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to save car');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    Alert.alert('Confirm Delete', 'Are you sure you want to remove this car?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            setLoading(true);
            await apiFetch(`/cars/${car.id}`, { method: 'DELETE' });
            navigation.goBack();
          } catch (e) {
            Alert.alert('Error', e.message || 'Failed to delete car');
            setLoading(false);
          }
        }
      }
    ]);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Plate Number</Text>
      <TextInput
        style={styles.input}
        value={plateNr}
        onChangeText={setPlateNr}
        placeholder="e.g. B-12-ABC"
        autoCapitalize="characters"
      />

      <Text style={styles.label}>Mark</Text>
      <TextInput
        style={styles.input}
        value={mark}
        onChangeText={setMark}
        placeholder="e.g. Toyota"
      />

      {userInfo?.is_premium ? (
        <>
          <Text style={styles.label}>Parking Spot (Optional)</Text>
          <TextInput
            style={styles.input}
            value={parkingSpot}
            onChangeText={setParkingSpot}
            placeholder="e.g. 12"
            keyboardType="numeric"
          />
        </>
      ) : (
        <Text style={styles.infoText}>
          Upgrade to Premium to reserve a parking spot.
        </Text>
      )}

      <TouchableOpacity style={styles.button} onPress={handleSave} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{isEditing ? 'Save Changes' : 'Add Car'}</Text>}
      </TouchableOpacity>

      {isEditing && (
        <TouchableOpacity style={[styles.button, styles.deleteButton]} onPress={handleDelete} disabled={loading}>
          <Text style={[styles.buttonText, styles.deleteButtonText]}>Delete Car</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#fff',
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 20,
    color: '#333',
  },
  infoText: {
    color: '#888',
    fontSize: 14,
    fontStyle: 'italic',
    marginBottom: 24,
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#007AFF',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ff3b30',
    marginTop: 16,
  },
  deleteButtonText: {
    color: '#ff3b30',
  },
});

export default CarDetailScreen;
