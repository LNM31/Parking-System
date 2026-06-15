import React, { useState, useContext, useLayoutEffect } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet, 
  Alert, 
  ActivityIndicator,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { apiFetch } from '../api';
import { AuthContext } from '../AuthContext';
import { Ionicons } from '@expo/vector-icons';

const MARKS = ['Toyota', 'BMW', 'Audi', 'Mercedes', 'Volkswagen', 'Ford', 'Renault', 'Dacia', 'Other'];

const CarDetailScreen = ({ route, navigation }) => {
  const { userInfo } = useContext(AuthContext);
  const car = route.params?.car || null;
  const isEditing = !!car;

  const [plateNr, setPlateNr] = useState(car ? car.plate_nr : '');
  const [mark, setMark] = useState(car ? car.mark : '');
  const [nickname, setNickname] = useState(car?.nickname || '');
  const [parkingSpot, setParkingSpot] = useState(car && car.parking_spot !== null ? String(car.parking_spot) : '');
  const [isDefault, setIsDefault] = useState(car?.is_default || false);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: isEditing ? 'Edit Vehicle' : 'Add Vehicle',
      headerTitleAlign: 'center',
      headerStyle: { backgroundColor: '#FAFAFA' },
      headerShadowVisible: false,
    });
  }, [navigation, isEditing]);

  const handleSave = async () => {
    if (!plateNr || !mark) {
      Alert.alert('Error', 'Plate Number and Mark are required.');
      return;
    }

    const payload = {
      plate_nr: plateNr,
      mark: mark,
      nickname: nickname || null,
      is_default: isDefault,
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
      Alert.alert('Error', e.message || 'Failed to save vehicle');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    Alert.alert('Confirm Delete', 'Are you sure you want to remove this vehicle?', [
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
            Alert.alert('Error', e.message || 'Failed to delete vehicle');
            setLoading(false);
          }
        }
      }
    ]);
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        
        {/* Stepper */}
        {!isEditing && (
          <View style={styles.stepperContainer}>
            <View style={styles.step}>
              <View style={[styles.stepCircle, styles.stepCircleActive]}><Text style={styles.stepTextActive}>1</Text></View>
              <Text style={styles.stepLabelActive}>Vehicle Details</Text>
            </View>
            <View style={styles.stepLine} />
            <View style={styles.step}>
              <View style={styles.stepCircle}><Text style={styles.stepText}>2</Text></View>
              <Text style={styles.stepLabel}>Review</Text>
            </View>
            <View style={styles.stepLine} />
            <View style={styles.step}>
              <View style={styles.stepCircle}><Text style={styles.stepText}>3</Text></View>
              <Text style={styles.stepLabel}>Done</Text>
            </View>
          </View>
        )}

        <Text style={styles.mainTitle}>{isEditing ? 'Edit vehicle' : 'Add a vehicle'}</Text>
        <Text style={styles.mainSubtitle}>Add your license plate number to your account to make reservations.</Text>

        {/* License Plate */}
        <Text style={styles.inputTitle}>License Plate Number</Text>
        <View style={styles.plateInputContainer}>
          <View style={styles.countryPatch}>
            <View style={styles.euStarsContainer}>
              <Ionicons name="star" size={6} color="#FFD700" />
              <Ionicons name="star" size={6} color="#FFD700" />
              <Ionicons name="star" size={6} color="#FFD700" />
            </View>
            <Text style={styles.countryText}>RO</Text>
          </View>
          <TextInput
            style={styles.plateInput}
            value={plateNr}
            onChangeText={setPlateNr}
            placeholder="B 123 ABC"
            placeholderTextColor="#A0A0A0"
            autoCapitalize="characters"
          />
          {plateNr.length > 0 && (
            <TouchableOpacity onPress={() => setPlateNr('')} style={styles.clearButton}>
              <Ionicons name="close-circle" size={20} color="#C4C4C4" />
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.helperText}>Format: 1-2 letters, 1-3 numbers, 3 letters{'\n'}Example: B 123 ABC</Text>

        {/* Mark Selector */}
        <Text style={styles.inputTitle}>Vehicle Mark</Text>
        <TouchableOpacity style={styles.selectorContainer} onPress={() => setModalVisible(true)}>
          <Text style={mark ? styles.selectorText : styles.selectorPlaceholder}>{mark || "Select Mark"}</Text>
          <Ionicons name="chevron-down" size={20} color="#A0A0A0" />
        </TouchableOpacity>

        {/* Nickname */}
        <Text style={styles.inputTitle}>Vehicle Nickname <Text style={styles.optional}>(optional)</Text></Text>
        <View style={styles.nicknameContainer}>
          <Ionicons name="car-outline" size={20} color="#8E8E93" style={styles.iconLeft} />
          <TextInput
            style={styles.nicknameInput}
            value={nickname}
            onChangeText={text => { if (text.length <= 20) setNickname(text); }}
            placeholder="e.g. My car, Family car"
            placeholderTextColor="#A0A0A0"
          />
          <Text style={styles.charCount}>{nickname.length}/20</Text>
        </View>

        {/* Parking Spot (Premium) */}
        {userInfo?.is_premium && (
          <>
            <Text style={styles.inputTitle}>Parking Spot <Text style={styles.optional}>(optional)</Text></Text>
            <View style={styles.nicknameContainer}>
              <Ionicons name="location-outline" size={20} color="#8E8E93" style={styles.iconLeft} />
              <TextInput
                style={styles.nicknameInput}
                value={parkingSpot}
                onChangeText={setParkingSpot}
                placeholder="e.g. 12"
                placeholderTextColor="#A0A0A0"
                keyboardType="numeric"
              />
            </View>
          </>
        )}

        {/* Is Default Checkbox */}
        <TouchableOpacity style={styles.checkboxContainer} onPress={() => setIsDefault(!isDefault)}>
          <Ionicons name={isDefault ? "checkbox" : "square-outline"} size={24} color={isDefault ? "#C9A25B" : "#A0A0A0"} />
          <Text style={styles.checkboxLabel}>Set as default vehicle</Text>
        </TouchableOpacity>

        {/* Safe Data Card */}
        <View style={styles.safeCard}>
          <Ionicons name="shield-checkmark-outline" size={32} color="#C9A25B" />
          <View style={styles.safeCardTextContainer}>
            <Text style={styles.safeCardTitle}>Your data is safe with us</Text>
            <Text style={styles.safeCardSubtitle}>We use industry-standard security to protect your information.</Text>
          </View>
        </View>

        {/* Action Buttons */}
        <TouchableOpacity style={styles.continueButton} onPress={handleSave} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.continueButtonText}>{isEditing ? 'Save Changes' : 'Continue'}</Text>}
        </TouchableOpacity>
        
        {isEditing ? (
          <TouchableOpacity style={styles.cancelButton} onPress={handleDelete} disabled={loading}>
            <Text style={[styles.cancelButtonText, { color: '#ff3b30' }]}>Delete Vehicle</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.cancelButton} onPress={() => navigation.goBack()}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        )}

        {/* Mark Selection Modal */}
        <Modal visible={modalVisible} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Select Vehicle Mark</Text>
              <ScrollView style={styles.modalScroll}>
                {MARKS.map(m => (
                  <TouchableOpacity key={m} style={styles.modalOption} onPress={() => { setMark(m); setModalVisible(false); }}>
                    <Text style={[styles.modalOptionText, mark === m && styles.modalOptionTextSelected]}>{m}</Text>
                    {mark === m && <Ionicons name="checkmark" size={20} color="#C9A25B" />}
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity style={styles.modalClose} onPress={() => setModalVisible(false)}>
                <Text style={styles.modalCloseText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  scrollContainer: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 40,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 30,
  },
  step: {
    alignItems: 'center',
  },
  stepCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  stepCircleActive: {
    backgroundColor: '#C9A25B',
  },
  stepText: {
    color: '#A0A0A0',
    fontSize: 14,
    fontWeight: '600',
  },
  stepTextActive: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  stepLabel: {
    fontSize: 12,
    color: '#A0A0A0',
  },
  stepLabelActive: {
    fontSize: 12,
    color: '#C9A25B',
    fontWeight: '600',
  },
  stepLine: {
    width: 40,
    height: 2,
    backgroundColor: '#F0F0F0',
    marginHorizontal: 10,
    marginBottom: 20,
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1C2A3A',
    marginBottom: 8,
  },
  mainSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 30,
    lineHeight: 20,
  },
  inputTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C2A3A',
    marginBottom: 8,
  },
  optional: {
    fontWeight: '400',
    color: '#8E8E93',
  },
  plateInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#A0AAB5',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    height: 60,
    overflow: 'hidden',
  },
  countryPatch: {
    width: 50,
    height: '100%',
    backgroundColor: '#0D1E4C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  euStarsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 20,
    justifyContent: 'center',
    marginBottom: 2,
  },
  countryText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  plateInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '600',
    color: '#1C2A3A',
    textAlign: 'center',
  },
  clearButton: {
    padding: 10,
  },
  helperText: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 8,
    marginBottom: 24,
    lineHeight: 18,
  },
  selectorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    height: 50,
    paddingHorizontal: 15,
    marginBottom: 24,
  },
  selectorText: {
    fontSize: 15,
    color: '#1C2A3A',
  },
  selectorPlaceholder: {
    fontSize: 15,
    color: '#A0A0A0',
  },
  nicknameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    height: 50,
    paddingHorizontal: 15,
    marginBottom: 24,
  },
  iconLeft: {
    marginRight: 10,
  },
  nicknameInput: {
    flex: 1,
    fontSize: 15,
    color: '#1C2A3A',
  },
  charCount: {
    fontSize: 13,
    color: '#A0A0A0',
    marginLeft: 10,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
  },
  checkboxLabel: {
    fontSize: 15,
    color: '#1C2A3A',
    marginLeft: 10,
    fontWeight: '500',
  },
  safeCard: {
    flexDirection: 'row',
    backgroundColor: '#FDFBF7',
    borderWidth: 1,
    borderColor: '#F2E8D9',
    borderRadius: 12,
    padding: 16,
    marginBottom: 30,
    alignItems: 'flex-start',
  },
  safeCardTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  safeCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C2A3A',
    marginBottom: 4,
  },
  safeCardSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 18,
  },
  continueButton: {
    backgroundColor: '#C9A25B',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  continueButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  cancelButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#6B7280',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    maxHeight: '70%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1C2A3A',
    marginBottom: 16,
    textAlign: 'center',
  },
  modalScroll: {
    marginBottom: 20,
  },
  modalOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  modalOptionText: {
    fontSize: 16,
    color: '#1C2A3A',
  },
  modalOptionTextSelected: {
    color: '#C9A25B',
    fontWeight: '600',
  },
  modalClose: {
    backgroundColor: '#F0F0F0',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalCloseText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C2A3A',
  }
});

export default CarDetailScreen;
