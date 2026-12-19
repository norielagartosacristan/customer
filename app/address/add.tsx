import { useAuth } from "@/contexts/AuthContext";
import {
  AddressType,
  Barangay,
  createAddress,
  getBarangays,
  getMunicipalities,
  getProvinces,
  Municipality,
  Province,
} from "@/services/addressService";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

const COLORS = {
  navy: "#102A4C",
  blue: "#2878E5",
  orange: "#FF9F43",
  white: "#FFFFFF",
  background: "#F5F8FC",
  muted: "#8492A6",
  border: "#E7EDF5",
  red: "#D64545",
};

type LocationOption = {
  code: string;
  name: string;
};

export default function AddAddressScreen() {
  const { user } = useAuth();

  const [recipientName, setRecipientName] = useState(
    user ? `${user.firstName} ${user.lastName}` : "",
  );
  const [recipientPhone, setRecipientPhone] = useState(user?.phone ?? "");
  const [streetAddress, setStreetAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [label, setLabel] = useState("");

  const [addressType, setAddressType] = useState<AddressType>("HOME");
  const [isDefault, setIsDefault] = useState(false);

  const [provinces, setProvinces] = useState<Province[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [barangays, setBarangays] = useState<Barangay[]>([]);

  const [selectedProvince, setSelectedProvince] = useState<Province | null>(
    null,
  );

  const [selectedMunicipality, setSelectedMunicipality] =
    useState<Municipality | null>(null);

  const [selectedBarangay, setSelectedBarangay] = useState<Barangay | null>(
    null,
  );

  const [loadingLocations, setLoadingLocations] = useState(true);
  const [loadingBarangays, setLoadingBarangays] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalOptions, setModalOptions] = useState<LocationOption[]>([]);
  const [modalTarget, setModalTarget] = useState<
    "province" | "municipality" | "barangay"
  >("province");

  useEffect(() => {
    loadProvinces();
  }, []);

  const loadProvinces = async () => {
    try {
      setLoadingLocations(true);

      const result = await getProvinces();
      setProvinces(result);
    } catch (error) {
      Alert.alert(
        "Unable to load provinces",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setLoadingLocations(false);
    }
  };

  const handleProvinceSelect = async (province: Province) => {
    setSelectedProvince(province);
    setSelectedMunicipality(null);
    setSelectedBarangay(null);

    setMunicipalities([]);
    setBarangays([]);
    setModalVisible(false);

    try {
      setLoadingLocations(true);

      const result = await getMunicipalities(province.code);
      setMunicipalities(result);
    } catch (error) {
      Alert.alert(
        "Unable to load municipalities",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setLoadingLocations(false);
    }
  };

  const handleMunicipalitySelect = async (municipality: Municipality) => {
    setSelectedMunicipality(municipality);
    setSelectedBarangay(null);
    setBarangays([]);
    setModalVisible(false);

    try {
      setLoadingBarangays(true);

      const result = await getBarangays(municipality.code);
      setBarangays(result);
    } catch (error) {
      Alert.alert(
        "Unable to load barangays",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setLoadingBarangays(false);
    }
  };

  const openProvincePicker = () => {
    setModalTarget("province");
    setModalTitle("Select Province");

    setModalOptions(
      provinces.map((item) => ({
        code: item.code,
        name: item.name,
      })),
    );

    setModalVisible(true);
  };

  const openMunicipalityPicker = () => {
    if (!selectedProvince) {
      Alert.alert("Select province", "Please select a province first.");
      return;
    }

    setModalTarget("municipality");
    setModalTitle("Select Municipality");

    setModalOptions(
      municipalities.map((item) => ({
        code: item.code,
        name: `${item.name}, ${item.province}`,
      })),
    );

    setModalVisible(true);
  };

  const openBarangayPicker = () => {
    if (!selectedMunicipality) {
      Alert.alert("Select municipality", "Please select a municipality first.");
      return;
    }

    setModalTarget("barangay");
    setModalTitle("Select Barangay");

    setModalOptions(
      barangays.map((item) => ({
        code: item.code,
        name: item.name,
      })),
    );

    setModalVisible(true);
  };

  const handleOptionSelect = (option: LocationOption) => {
    if (modalTarget === "province") {
      const province = provinces.find((item) => item.code === option.code);

      if (province) {
        handleProvinceSelect(province);
      }

      return;
    }

    if (modalTarget === "municipality") {
      const municipality = municipalities.find(
        (item) => item.code === option.code,
      );

      if (municipality) {
        handleMunicipalitySelect(municipality);
      }

      return;
    }

    const barangay = barangays.find((item) => item.code === option.code);

    if (barangay) {
      setSelectedBarangay(barangay);
    }

    setModalVisible(false);
  };

  const handleSave = async () => {
    if (recipientName.trim().length < 2) {
      Alert.alert("Required", "Please enter the recipient's full name.");
      return;
    }

    if (recipientPhone.trim().length < 10) {
      Alert.alert("Invalid phone number", "Please enter a valid phone number.");
      return;
    }

    if (streetAddress.trim().length < 5) {
      Alert.alert("Required", "Please enter your street address.");
      return;
    }

    if (!selectedProvince) {
      Alert.alert("Required", "Please select a province.");
      return;
    }

    if (!selectedMunicipality) {
      Alert.alert("Required", "Please select a municipality.");
      return;
    }

    if (!selectedBarangay) {
      Alert.alert("Required", "Please select a barangay.");
      return;
    }

    try {
      setSaving(true);

      await createAddress({
        label: label.trim() || undefined,
        type: addressType,
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        streetAddress: streetAddress.trim(),

        provinceCode: selectedProvince.code,
        municipalityCode: selectedMunicipality.code,
        barangayCode: selectedBarangay.code,

        landmark: landmark.trim() || null,
        isDefault,
      });

      Alert.alert(
        "Address saved",
        "Your delivery address has been saved successfully.",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ],
      );
    } catch (error) {
      Alert.alert(
        "Unable to save address",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
        </Pressable>

        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Add Delivery Address</Text>
          <Text style={styles.headerSubtitle}>
            Where should we deliver your order?
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recipient Information</Text>

            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              style={styles.input}
              value={recipientName}
              onChangeText={setRecipientName}
              placeholder="Recipient's full name"
              placeholderTextColor={COLORS.muted}
              autoCapitalize="words"
            />

            <Text style={styles.label}>Phone Number *</Text>
            <TextInput
              style={styles.input}
              value={recipientPhone}
              onChangeText={setRecipientPhone}
              placeholder="09XXXXXXXXX"
              placeholderTextColor={COLORS.muted}
              keyboardType="phone-pad"
              maxLength={20}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Address Details</Text>

            <Text style={styles.label}>Address Type *</Text>

            <View style={styles.typeRow}>
              {(["HOME", "WORK", "OTHER"] as AddressType[]).map((type) => (
                <Pressable
                  key={type}
                  onPress={() => setAddressType(type)}
                  style={[
                    styles.typeButton,
                    addressType === type && styles.typeButtonActive,
                  ]}
                >
                  <Ionicons
                    name={
                      type === "HOME"
                        ? "home-outline"
                        : type === "WORK"
                          ? "briefcase-outline"
                          : "location-outline"
                    }
                    size={17}
                    color={addressType === type ? COLORS.white : COLORS.navy}
                  />
                  <Text
                    style={[
                      styles.typeText,
                      addressType === type && styles.typeTextActive,
                    ]}
                  >
                    {type.charAt(0) + type.slice(1).toLowerCase()}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Address Label (Optional)</Text>
            <TextInput
              style={styles.input}
              value={label}
              onChangeText={setLabel}
              placeholder="e.g. My House, Office"
              placeholderTextColor={COLORS.muted}
              maxLength={50}
            />

            <Text style={styles.label}>Street / House / Building *</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={streetAddress}
              onChangeText={setStreetAddress}
              placeholder="House number, street, subdivision or building"
              placeholderTextColor={COLORS.muted}
              multiline
              textAlignVertical="top"
            />

            <Text style={styles.label}>Landmark (Optional)</Text>
            <TextInput
              style={styles.input}
              value={landmark}
              onChangeText={setLandmark}
              placeholder="Near school, church, store, etc."
              placeholderTextColor={COLORS.muted}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Delivery Location</Text>

            <Text style={styles.label}>Province *</Text>

            <Pressable
              style={styles.selectButton}
              onPress={openProvincePicker}
              disabled={loadingLocations}
            >
              <Text
                style={[
                  styles.selectText,
                  !selectedProvince && styles.placeholder,
                ]}
              >
                {loadingLocations && !selectedProvince
                  ? "Loading provinces..."
                  : (selectedProvince?.name ?? "Select province")}
              </Text>

              {loadingLocations && !selectedProvince ? (
                <ActivityIndicator size="small" color={COLORS.blue} />
              ) : (
                <Ionicons name="chevron-down" size={19} color={COLORS.muted} />
              )}
            </Pressable>

            <Text style={styles.label}>Municipality *</Text>

            <Pressable
              style={[
                styles.selectButton,
                !selectedProvince && styles.disabledSelect,
              ]}
              onPress={openMunicipalityPicker}
              disabled={!selectedProvince || loadingLocations}
            >
              <Text
                style={[
                  styles.selectText,
                  !selectedMunicipality && styles.placeholder,
                ]}
              >
                {loadingLocations && selectedProvince
                  ? "Loading municipalities..."
                  : (selectedMunicipality?.name ?? "Select municipality")}
              </Text>

              {loadingLocations && selectedProvince ? (
                <ActivityIndicator size="small" color={COLORS.blue} />
              ) : (
                <Ionicons name="chevron-down" size={19} color={COLORS.muted} />
              )}
            </Pressable>

            <Text style={styles.label}>Barangay *</Text>

            <Pressable
              style={[
                styles.selectButton,
                !selectedMunicipality && styles.disabledSelect,
              ]}
              onPress={openBarangayPicker}
              disabled={!selectedMunicipality || loadingBarangays}
            >
              <Text
                style={[
                  styles.selectText,
                  !selectedBarangay && styles.placeholder,
                ]}
              >
                {loadingBarangays
                  ? "Loading barangays..."
                  : (selectedBarangay?.name ?? "Select barangay")}
              </Text>

              {loadingBarangays ? (
                <ActivityIndicator size="small" color={COLORS.blue} />
              ) : (
                <Ionicons name="chevron-down" size={19} color={COLORS.muted} />
              )}
            </Pressable>

            <View style={styles.locationNote}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color={COLORS.blue}
              />

              <Text style={styles.locationNoteText}>
                Delivery availability and fee will be checked using your
                selected barangay and municipality.
              </Text>
            </View>
          </View>

          <View style={styles.defaultCard}>
            <View style={styles.defaultInfo}>
              <Text style={styles.defaultTitle}>Set as default address</Text>
              <Text style={styles.defaultSubtitle}>
                Use this address for future orders.
              </Text>
            </View>

            <Switch
              value={isDefault}
              onValueChange={setIsDefault}
              trackColor={{ false: COLORS.border, true: COLORS.blue }}
              thumbColor={COLORS.white}
            />
          </View>

          <Pressable
            style={[styles.saveButton, saving && styles.buttonDisabled]}
            onPress={handleSave}
            disabled={saving || loadingLocations || loadingBarangays}
          >
            {saving ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <Ionicons name="location" size={19} color={COLORS.white} />
                <Text style={styles.saveButtonText}>Save Address</Text>
              </>
            )}
          </Pressable>

          <Text style={styles.footer}>MOVO GO • Local delivery made easy.</Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{modalTitle}</Text>

              <Pressable onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={23} color={COLORS.navy} />
              </Pressable>
            </View>

            {modalOptions.length === 0 ? (
              <View style={styles.emptyOptions}>
                <Text style={styles.emptyOptionsText}>
                  No locations available.
                </Text>
              </View>
            ) : (
              <FlatList
                data={modalOptions}
                keyExtractor={(item) => item.code}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.optionRow}
                    onPress={() => handleOptionSelect(item)}
                  >
                    <Text style={styles.optionText}>{item.name}</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={COLORS.muted}
                    />
                  </Pressable>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 17,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: "900",
    color: COLORS.navy,
  },
  headerSubtitle: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 4,
  },
  content: {
    padding: 17,
    paddingBottom: 45,
  },
  section: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    padding: 17,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: COLORS.navy,
    marginBottom: 17,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.navy,
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 13,
    color: COLORS.navy,
    fontSize: 13,
    backgroundColor: "#FCFDFF",
  },
  multilineInput: {
    minHeight: 75,
    paddingTop: 13,
  },
  typeRow: {
    flexDirection: "row",
    gap: 8,
  },
  typeButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
  },
  typeButtonActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  typeText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.navy,
  },
  typeTextActive: {
    color: COLORS.white,
  },
  selectButton: {
    minHeight: 49,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FCFDFF",
  },
  disabledSelect: {
    backgroundColor: "#F1F3F6",
  },
  selectText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.navy,
  },
  placeholder: {
    color: COLORS.muted,
  },
  locationNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 14,
    padding: 11,
    borderRadius: 10,
    backgroundColor: "#EAF2FF",
  },
  locationNoteText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.navy,
  },
  defaultCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 17,
  },
  defaultInfo: {
    flex: 1,
    paddingRight: 12,
  },
  defaultTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.navy,
  },
  defaultSubtitle: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 4,
  },
  saveButton: {
    minHeight: 53,
    borderRadius: 13,
    backgroundColor: COLORS.blue,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: "900",
    color: COLORS.white,
  },
  footer: {
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 23,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "#00000066",
  },
  modalCard: {
    maxHeight: "75%",
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 19,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: COLORS.navy,
  },
  optionRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  optionText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.navy,
  },
  emptyOptions: {
    paddingVertical: 35,
    alignItems: "center",
  },
  emptyOptionsText: {
    color: COLORS.muted,
    fontSize: 13,
  },
});
