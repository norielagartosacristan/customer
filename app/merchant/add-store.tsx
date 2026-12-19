import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import {
    getBarangays,
    getMunicipalities,
    getProvinces,
    type Barangay,
    type Municipality,
    type Province,
} from "../../services/addressService";

import {
    createMerchantStore,
    uploadMerchantStorePermit,
} from "../../services/merchantStoreService";

import type { MerchantStore } from "../../services/merchantAccessService";

const C = {
  background: "#F7F5F0",
  surface: "#FFFFFF",
  charcoal: "#262822",
  secondary: "#66675F",
  muted: "#96968C",
  border: "#E8E5DC",
  gold: "#B69A62",
  goldLight: "#F3EDDF",
  success: "#43836A",
  danger: "#C45B50",
};

type PermitFile = {
  uri: string;
  fileName: string;
  mimeType: string;
  size?: number;
};

type LocationOption = {
  label: string;
  value: string;
};

type LocationPickerProps = {
  label: string;
  placeholder: string;
  value: string;
  options: LocationOption[];
  disabled?: boolean;
  loading?: boolean;
  onSelect: (value: string) => void;
};

function LocationPicker({
  label,
  placeholder,
  value,
  options,
  disabled,
  loading,
  onSelect,
}: LocationPickerProps) {
  const [visible, setVisible] = useState(false);

  const selected = options.find((item) => item.value === value);

  return (
    <>
      <Text style={styles.fieldLabel}>{label}</Text>

      <Pressable
        style={[styles.picker, disabled && styles.disabledField]}
        disabled={disabled || loading}
        onPress={() => setVisible(true)}
      >
        <Text style={[styles.pickerText, !selected && styles.placeholder]}>
          {loading ? "Loading..." : selected?.label || placeholder}
        </Text>

        {loading ? (
          <ActivityIndicator size="small" color={C.gold} />
        ) : (
          <Ionicons name="chevron-down" size={19} color={C.secondary} />
        )}
      </Pressable>

      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setVisible(false)}
          />

          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{label}</Text>

              <Pressable onPress={() => setVisible(false)}>
                <Ionicons name="close-circle" size={27} color={C.muted} />
              </Pressable>
            </View>

            <ScrollView style={styles.optionList}>
              {options.map((option) => {
                const active = option.value === value;

                return (
                  <Pressable
                    key={option.value}
                    style={[styles.option, active && styles.activeOption]}
                    onPress={() => {
                      onSelect(option.value);
                      setVisible(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        active && styles.activeOptionText,
                      ]}
                    >
                      {option.label}
                    </Text>

                    {active && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={C.gold}
                      />
                    )}
                  </Pressable>
                );
              })}

              {options.length === 0 && (
                <Text style={styles.emptyOptions}>No available options.</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

export default function AddStoreScreen() {
  const [step, setStep] = useState(0);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");

  const [provinceCode, setProvinceCode] = useState("");
  const [municipalityCode, setMunicipalityCode] = useState("");
  const [barangayCode, setBarangayCode] = useState("");

  const [streetAddress, setStreetAddress] = useState("");
  const [landmark, setLandmark] = useState("");

  const [permitNumber, setPermitNumber] = useState("");
  const [permitFile, setPermitFile] = useState<PermitFile | null>(null);

  const [provinces, setProvinces] = useState<Province[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [barangays, setBarangays] = useState<Barangay[]>([]);

  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [loadingMunicipalities, setLoadingMunicipalities] = useState(false);
  const [loadingBarangays, setLoadingBarangays] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [uploadingPermit, setUploadingPermit] = useState(false);
  const [error, setError] = useState("");

  // Retain the created store if permit upload fails.
  const [createdStore, setCreatedStore] = useState<MerchantStore | null>(null);

  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadInitialProvinces() {
      try {
        setLoadingProvinces(true);

        const result = await getProvinces();

        if (active) {
          setProvinces(result);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load provinces.",
          );
        }
      } finally {
        if (active) {
          setLoadingProvinces(false);
        }
      }
    }

    loadInitialProvinces();

    return () => {
      active = false;
    };
  }, []);

  async function handleProvinceChange(code: string) {
    setProvinceCode(code);
    setMunicipalityCode("");
    setBarangayCode("");
    setMunicipalities([]);
    setBarangays([]);
    setError("");

    try {
      setLoadingMunicipalities(true);

      const result = await getMunicipalities(code);
      setMunicipalities(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load municipalities.",
      );
    } finally {
      setLoadingMunicipalities(false);
    }
  }

  async function handleMunicipalityChange(code: string) {
    setMunicipalityCode(code);
    setBarangayCode("");
    setBarangays([]);
    setError("");

    try {
      setLoadingBarangays(true);

      const result = await getBarangays(code);
      setBarangays(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load barangays.",
      );
    } finally {
      setLoadingBarangays(false);
    }
  }

  async function handlePermitSelection() {
    setError("");

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.length) {
        return;
      }

      const file = result.assets[0];

      if (file.size && file.size > 10 * 1024 * 1024) {
        setError("The business permit must not exceed 10 MB.");
        return;
      }

      const extension = file.name.split(".").pop()?.toLowerCase();

      const mimeType =
        file.mimeType ||
        (extension === "pdf"
          ? "application/pdf"
          : extension === "png"
            ? "image/png"
            : extension === "webp"
              ? "image/webp"
              : "image/jpeg");

      setPermitFile({
        uri: file.uri,
        fileName: file.name,
        mimeType,
        size: file.size,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to select business permit.",
      );
    }
  }

  function validateCurrentStep(): boolean {
    setError("");

    if (step === 0) {
      if (name.trim().length < 2) {
        setError("Store name must contain at least 2 characters.");
        return false;
      }

      if (name.trim().length > 100) {
        setError("Store name cannot exceed 100 characters.");
        return false;
      }

      if (description.trim().length > 1000) {
        setError("Description cannot exceed 1,000 characters.");
        return false;
      }

      if (phone.trim() && phone.trim().length < 10) {
        setError("Please enter a valid business phone number.");
        return false;
      }

      if (phone.trim().length > 20) {
        setError("Phone number cannot exceed 20 characters.");
        return false;
      }
    }

    if (step === 1) {
      if (!provinceCode || !municipalityCode || !barangayCode) {
        setError("Please select your complete business location.");
        return false;
      }

      if (streetAddress.trim().length < 3) {
        setError("Please enter your street address.");
        return false;
      }

      if (streetAddress.trim().length > 255) {
        setError("Street address cannot exceed 255 characters.");
        return false;
      }

      if (landmark.trim().length > 255) {
        setError("Landmark cannot exceed 255 characters.");
        return false;
      }
    }

    if (step === 2) {
      if (!permitNumber.trim()) {
        setError("Business permit number is required.");
        return false;
      }

      if (permitNumber.trim().length > 100) {
        setError("Permit number cannot exceed 100 characters.");
        return false;
      }

      if (!permitFile) {
        setError("Please attach your business permit document.");
        return false;
      }
    }

    return true;
  }

  function handleNext() {
    if (!validateCurrentStep()) return;

    setStep((current) => Math.min(current + 1, 3));
  }

  function handleBack() {
    setError("");
    setStep((current) => Math.max(current - 1, 0));
  }

  async function handleSubmit() {
    if (!validateCurrentStep()) return;
    if (!permitFile) return;

    setSubmitting(true);
    setError("");

    try {
      const store = await createMerchantStore({
        name: name.trim(),
        description: description.trim(),
        phone: phone.trim(),
        provinceCode,
        municipalityCode,
        barangayCode,
        streetAddress: streetAddress.trim(),
        landmark: landmark.trim(),
        permitNumber: permitNumber.trim(),
      });

      // Save the store immediately so we can retry permit upload
      // without creating another store application.
      setCreatedStore(store);

      await uploadPermit(store);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit store application.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function uploadPermit(store: MerchantStore) {
    if (!permitFile) return;

    setUploadingPermit(true);
    setError("");

    try {
      await uploadMerchantStorePermit(store.id, {
        uri: permitFile.uri,
        fileName: permitFile.fileName,
        mimeType: permitFile.mimeType,
      });

      setCompleted(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Store created, but permit upload failed.",
      );
    } finally {
      setUploadingPermit(false);
    }
  }

  const provinceName =
    provinces.find((item) => item.code === provinceCode)?.name || "";

  const municipalityName =
    municipalities.find((item) => item.code === municipalityCode)?.name || "";

  const barangayName =
    barangays.find((item) => item.code === barangayCode)?.name || "";

  const steps = ["Business", "Location", "Permit", "Review"];

  if (completed) {
    return (
      <View style={styles.successScreen}>
        <View style={styles.successIcon}>
          <Ionicons name="checkmark" size={44} color={C.surface} />
        </View>

        <Text style={styles.successTitle}>Application Submitted</Text>

        <Text style={styles.successDescription}>
          Your store application has been successfully submitted. Our team will
          review your business details and permit.
        </Text>

        <View style={styles.pendingCard}>
          <Ionicons name="time-outline" size={23} color={C.gold} />

          <View style={{ flex: 1 }}>
            <Text style={styles.pendingTitle}>Pending Approval</Text>
            <Text style={styles.pendingText}>
              Your store will become available after admin approval.
            </Text>
          </View>
        </View>

        {createdStore?.name && (
          <Text style={styles.successStoreName}>{createdStore.name}</Text>
        )}

        <Pressable
          style={styles.primaryButton}
          onPress={() => router.replace("/merchant" as never)}
        >
          <Text style={styles.primaryButtonText}>
            Return to Merchant Workspace
          </Text>
        </Pressable>
      </View>
    );
  }

  if (createdStore) {
    return (
      <View style={styles.successScreen}>
        <View style={styles.warningIcon}>
          <Ionicons name="document-text-outline" size={39} color={C.gold} />
        </View>

        <Text style={styles.successTitle}>Store Created Successfully</Text>

        <Text style={styles.successDescription}>
          Your store application has been created, but the business permit
          document could not be uploaded.
        </Text>

        <View style={styles.pendingCard}>
          <Ionicons
            name="information-circle-outline"
            size={23}
            color={C.gold}
          />

          <View style={{ flex: 1 }}>
            <Text style={styles.pendingTitle}>Store: {createdStore.name}</Text>
            <Text style={styles.pendingText}>
              Do not create another application. Retry the permit upload below.
            </Text>
          </View>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Pressable
          style={[
            styles.primaryButton,
            uploadingPermit && styles.buttonDisabled,
          ]}
          disabled={uploadingPermit}
          onPress={() => uploadPermit(createdStore)}
        >
          {uploadingPermit ? (
            <ActivityIndicator color={C.surface} />
          ) : (
            <Text style={styles.primaryButtonText}>Retry Permit Upload</Text>
          )}
        </Pressable>

        <Pressable
          style={styles.textButton}
          onPress={() => router.replace("/merchant" as never)}
        >
          <Text style={styles.textButtonLabel}>
            Return to Merchant Workspace
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.brand}>MOVO</Text>
            <Text style={styles.headerCaption}>MERCHANT REGISTRATION</Text>
          </View>

          <Pressable style={styles.closeButton} onPress={() => router.back()}>
            <Ionicons name="close" size={23} color={C.charcoal} />
          </Pressable>
        </View>

        <Text style={styles.heading}>Add New Store</Text>
        <Text style={styles.subheading}>
          Register another business under your merchant account.
        </Text>
      </View>

      <View style={styles.progressContainer}>
        {steps.map((item, index) => {
          const active = index === step;
          const done = index < step;

          return (
            <View key={item} style={styles.progressItem}>
              <View
                style={[
                  styles.progressCircle,
                  (active || done) && styles.progressCircleActive,
                ]}
              >
                {done ? (
                  <Ionicons name="checkmark" size={15} color={C.surface} />
                ) : (
                  <Text
                    style={[
                      styles.progressNumber,
                      active && styles.progressNumberActive,
                    ]}
                  >
                    {index + 1}
                  </Text>
                )}
              </View>

              <Text
                style={[
                  styles.progressLabel,
                  active && styles.progressLabelActive,
                ]}
              >
                {item}
              </Text>
            </View>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stepHeader}>
          <Text style={styles.stepTitle}>{steps[step]}</Text>

          <Text style={styles.stepCounter}>STEP {step + 1} OF 4</Text>
        </View>

        {step === 0 && (
          <View style={styles.card}>
            <Text style={styles.cardDescription}>
              Tell us about the business you want to register.
            </Text>

            <Text style={styles.fieldLabel}>Store / Business Name *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Enter business name"
              placeholderTextColor={C.muted}
              maxLength={100}
            />

            <Text style={styles.fieldLabel}>Business Description</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={description}
              onChangeText={setDescription}
              placeholder="Describe your business and products"
              placeholderTextColor={C.muted}
              multiline
              textAlignVertical="top"
              maxLength={1000}
            />

            <Text style={styles.characterCount}>{description.length}/1000</Text>

            <Text style={styles.fieldLabel}>Business Phone Number</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="09XXXXXXXXX"
              placeholderTextColor={C.muted}
              keyboardType="phone-pad"
              maxLength={20}
            />

            <Text style={styles.helperText}>
              Optional. Provide a contact number customers can use to reach your
              business.
            </Text>
          </View>
        )}

        {step === 1 && (
          <View style={styles.card}>
            <Text style={styles.cardDescription}>
              Select the official location of your business.
            </Text>

            <LocationPicker
              label="Province *"
              placeholder="Select province"
              value={provinceCode}
              options={provinces.map((item) => ({
                label: item.name,
                value: item.code,
              }))}
              loading={loadingProvinces}
              onSelect={handleProvinceChange}
            />

            <LocationPicker
              label="Municipality / City *"
              placeholder="Select municipality"
              value={municipalityCode}
              options={municipalities.map((item) => ({
                label: item.name,
                value: item.code,
              }))}
              disabled={!provinceCode}
              loading={loadingMunicipalities}
              onSelect={handleMunicipalityChange}
            />

            <LocationPicker
              label="Barangay *"
              placeholder="Select barangay"
              value={barangayCode}
              options={barangays.map((item) => ({
                label: item.name,
                value: item.code,
              }))}
              disabled={!municipalityCode}
              loading={loadingBarangays}
              onSelect={(code) => {
                setBarangayCode(code);
                setError("");
              }}
            />

            <Text style={styles.fieldLabel}>
              Street Address / Building / Unit *
            </Text>
            <TextInput
              style={styles.input}
              value={streetAddress}
              onChangeText={setStreetAddress}
              placeholder="House number, street, building"
              placeholderTextColor={C.muted}
              maxLength={255}
            />

            <Text style={styles.fieldLabel}>Landmark</Text>
            <TextInput
              style={styles.input}
              value={landmark}
              onChangeText={setLandmark}
              placeholder="Nearby landmark (optional)"
              placeholderTextColor={C.muted}
              maxLength={255}
            />

            <Text style={styles.helperText}>
              Please provide an accurate business address for verification and
              delivery operations.
            </Text>
          </View>
        )}

        {step === 2 && (
          <View style={styles.card}>
            <Text style={styles.cardDescription}>
              Provide your business permit information for verification.
            </Text>

            <Text style={styles.fieldLabel}>Business Permit Number *</Text>
            <TextInput
              style={styles.input}
              value={permitNumber}
              onChangeText={setPermitNumber}
              placeholder="Enter permit number"
              placeholderTextColor={C.muted}
              maxLength={100}
              autoCapitalize="characters"
            />

            <Text style={styles.fieldLabel}>Business Permit Document *</Text>

            <Pressable style={styles.uploadBox} onPress={handlePermitSelection}>
              <View style={styles.uploadIcon}>
                <Ionicons
                  name="cloud-upload-outline"
                  size={28}
                  color={C.gold}
                />
              </View>

              <Text style={styles.uploadTitle}>
                {permitFile ? "Change Document" : "Upload Business Permit"}
              </Text>

              <Text style={styles.uploadDescription}>
                PDF, JPG, PNG or WebP · Maximum 10 MB
              </Text>
            </Pressable>

            {permitFile && (
              <View style={styles.selectedFile}>
                <Ionicons
                  name="document-text-outline"
                  size={25}
                  color={C.gold}
                />

                <View style={{ flex: 1 }}>
                  <Text style={styles.fileName} numberOfLines={1}>
                    {permitFile.fileName}
                  </Text>
                  <Text style={styles.fileDetails}>
                    {permitFile.size
                      ? `${(permitFile.size / 1024 / 1024).toFixed(2)} MB`
                      : "Document selected"}
                  </Text>
                </View>

                <Pressable onPress={() => setPermitFile(null)}>
                  <Ionicons name="trash-outline" size={21} color={C.danger} />
                </Pressable>
              </View>
            )}

            <View style={styles.notice}>
              <Ionicons
                name="shield-checkmark-outline"
                size={19}
                color={C.gold}
              />
              <Text style={styles.noticeText}>
                Your business permit is stored privately and is accessible only
                through authorized verification.
              </Text>
            </View>
          </View>
        )}

        {step === 3 && (
          <View style={styles.card}>
            <Text style={styles.cardDescription}>
              Review your business information before submitting.
            </Text>

            <ReviewSection title="BUSINESS DETAILS">
              <ReviewRow label="Business Name" value={name} />
              <ReviewRow
                label="Description"
                value={description || "Not provided"}
              />
              <ReviewRow label="Phone" value={phone || "Not provided"} />
            </ReviewSection>

            <ReviewSection title="BUSINESS LOCATION">
              <ReviewRow label="Province" value={provinceName} />
              <ReviewRow label="Municipality" value={municipalityName} />
              <ReviewRow label="Barangay" value={barangayName} />
              <ReviewRow label="Street Address" value={streetAddress} />
              <ReviewRow label="Landmark" value={landmark || "Not provided"} />
            </ReviewSection>

            <ReviewSection title="BUSINESS PERMIT">
              <ReviewRow label="Permit Number" value={permitNumber} />
              <ReviewRow
                label="Document"
                value={permitFile?.fileName || "Not selected"}
              />
            </ReviewSection>

            <View style={styles.notice}>
              <Ionicons
                name="information-circle-outline"
                size={20}
                color={C.gold}
              />
              <Text style={styles.noticeText}>
                After submission, your store will remain pending until an
                administrator approves your application.
              </Text>
            </View>
          </View>
        )}

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={19} color={C.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.navigationButtons}>
          {step > 0 && (
            <Pressable
              style={styles.backButton}
              onPress={handleBack}
              disabled={submitting}
            >
              <Ionicons name="arrow-back" size={17} color={C.charcoal} />
              <Text style={styles.backButtonText}>Back</Text>
            </Pressable>
          )}

          <Pressable
            style={[
              styles.primaryButton,
              step > 0 && styles.nextButton,
              submitting && styles.buttonDisabled,
            ]}
            disabled={submitting}
            onPress={step === 3 ? handleSubmit : handleNext}
          >
            {submitting ? (
              <ActivityIndicator color={C.surface} />
            ) : (
              <>
                <Text style={styles.primaryButtonText}>
                  {step === 3 ? "Submit Application" : "Continue"}
                </Text>
                <Ionicons
                  name={
                    step === 3 ? "checkmark-circle-outline" : "arrow-forward"
                  }
                  size={18}
                  color={C.surface}
                />
              </>
            )}
          </Pressable>
        </View>

        <Text style={styles.footerText}>
          MOVO · Growing local businesses together
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ReviewSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.reviewSection}>
      <Text style={styles.reviewHeading}>{title}</Text>
      {children}
    </View>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.reviewRow}>
      <Text style={styles.reviewLabel}>{label}</Text>
      <Text style={styles.reviewValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.background,
  },

  header: {
    backgroundColor: C.surface,
    paddingTop: 55,
    paddingHorizontal: 23,
    paddingBottom: 25,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },

  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  brand: {
    color: C.charcoal,
    fontSize: 23,
    fontWeight: "900",
    letterSpacing: 3,
  },

  headerCaption: {
    color: C.gold,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 4,
  },

  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: C.background,
    alignItems: "center",
    justifyContent: "center",
  },

  heading: {
    color: C.charcoal,
    fontSize: 25,
    fontWeight: "900",
    marginTop: 25,
  },

  subheading: {
    color: C.secondary,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 7,
  },

  progressContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 19,
    backgroundColor: C.surface,
  },

  progressItem: {
    alignItems: "center",
    flex: 1,
    gap: 7,
  },

  progressCircle: {
    width: 29,
    height: 29,
    borderRadius: 15,
    backgroundColor: C.background,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },

  progressCircleActive: {
    backgroundColor: C.gold,
    borderColor: C.gold,
  },

  progressNumber: {
    color: C.muted,
    fontSize: 11,
    fontWeight: "800",
  },

  progressNumberActive: {
    color: C.surface,
  },

  progressLabel: {
    color: C.muted,
    fontSize: 9,
    fontWeight: "600",
  },

  progressLabelActive: {
    color: C.charcoal,
    fontWeight: "900",
  },

  content: {
    padding: 18,
    paddingBottom: 45,
  },

  stepHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },

  stepTitle: {
    color: C.charcoal,
    fontSize: 19,
    fontWeight: "900",
  },

  stepCounter: {
    color: C.gold,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },

  card: {
    backgroundColor: C.surface,
    borderRadius: 19,
    padding: 19,
    borderWidth: 1,
    borderColor: C.border,
  },

  cardDescription: {
    color: C.secondary,
    fontSize: 12,
    lineHeight: 19,
    marginBottom: 20,
  },

  fieldLabel: {
    color: C.charcoal,
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 8,
    marginTop: 15,
  },

  input: {
    backgroundColor: C.background,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: C.charcoal,
    fontSize: 13,
  },

  multilineInput: {
    minHeight: 105,
    textAlignVertical: "top",
  },

  characterCount: {
    color: C.muted,
    textAlign: "right",
    fontSize: 10,
    marginTop: 5,
  },

  helperText: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 9,
  },

  picker: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: C.background,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 15,
  },

  pickerText: {
    color: C.charcoal,
    fontSize: 12,
    flex: 1,
  },

  placeholder: {
    color: C.muted,
  },

  disabledField: {
    opacity: 0.5,
  },

  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },

  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "#00000055",
  },

  modalContent: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 23,
    borderTopRightRadius: 23,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 35,
    maxHeight: "75%",
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 13,
  },

  modalTitle: {
    color: C.charcoal,
    fontSize: 17,
    fontWeight: "900",
  },

  optionList: {
    maxHeight: 430,
  },

  option: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },

  activeOption: {
    backgroundColor: C.goldLight,
    paddingHorizontal: 10,
    borderRadius: 9,
  },

  optionText: {
    color: C.charcoal,
    fontSize: 13,
  },

  activeOptionText: {
    fontWeight: "800",
  },

  emptyOptions: {
    color: C.muted,
    textAlign: "center",
    padding: 25,
  },

  uploadBox: {
    borderWidth: 1,
    borderColor: C.gold,
    borderStyle: "dashed",
    borderRadius: 15,
    backgroundColor: "#FCFAF5",
    padding: 23,
    alignItems: "center",
  },

  uploadIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: C.goldLight,
    alignItems: "center",
    justifyContent: "center",
  },

  uploadTitle: {
    color: C.charcoal,
    fontSize: 13,
    fontWeight: "900",
    marginTop: 12,
  },

  uploadDescription: {
    color: C.muted,
    fontSize: 10,
    marginTop: 6,
    textAlign: "center",
  },

  selectedFile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    backgroundColor: C.goldLight,
    borderRadius: 12,
    padding: 13,
    marginTop: 13,
  },

  fileName: {
    color: C.charcoal,
    fontSize: 11,
    fontWeight: "800",
  },

  fileDetails: {
    color: C.secondary,
    fontSize: 10,
    marginTop: 4,
  },

  notice: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: C.goldLight,
    borderRadius: 12,
    padding: 13,
    marginTop: 19,
    alignItems: "flex-start",
  },

  noticeText: {
    flex: 1,
    color: C.secondary,
    fontSize: 10,
    lineHeight: 17,
  },

  reviewSection: {
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },

  reviewHeading: {
    color: C.gold,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
    marginBottom: 12,
  },

  reviewRow: {
    marginBottom: 11,
  },

  reviewLabel: {
    color: C.muted,
    fontSize: 10,
    marginBottom: 4,
  },

  reviewValue: {
    color: C.charcoal,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
  },

  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    backgroundColor: "#FCEDEA",
    borderRadius: 12,
    padding: 13,
    marginTop: 14,
  },

  errorText: {
    flex: 1,
    color: C.danger,
    fontSize: 11,
    lineHeight: 17,
  },

  navigationButtons: {
    flexDirection: "row",
    gap: 10,
    marginTop: 20,
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
    backgroundColor: C.surface,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: C.border,
  },

  backButtonText: {
    color: C.charcoal,
    fontSize: 12,
    fontWeight: "800",
  },

  primaryButton: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
    backgroundColor: C.charcoal,
    paddingVertical: 16,
    paddingHorizontal: 15,
    borderRadius: 13,
  },

  nextButton: {
    flex: 1,
  },

  primaryButtonText: {
    color: C.surface,
    fontSize: 12,
    fontWeight: "900",
  },

  buttonDisabled: {
    opacity: 0.6,
  },

  footerText: {
    color: C.muted,
    fontSize: 10,
    textAlign: "center",
    marginTop: 25,
  },

  successScreen: {
    flex: 1,
    backgroundColor: C.background,
    alignItems: "center",
    justifyContent: "center",
    padding: 26,
  },

  successIcon: {
    width: 82,
    height: 82,
    borderRadius: 28,
    backgroundColor: C.success,
    alignItems: "center",
    justifyContent: "center",
  },

  warningIcon: {
    width: 82,
    height: 82,
    borderRadius: 28,
    backgroundColor: C.goldLight,
    alignItems: "center",
    justifyContent: "center",
  },

  successTitle: {
    color: C.charcoal,
    fontSize: 23,
    fontWeight: "900",
    textAlign: "center",
    marginTop: 24,
  },

  successDescription: {
    color: C.secondary,
    fontSize: 12,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 12,
    marginBottom: 22,
  },

  pendingCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 15,
    padding: 16,
    width: "100%",
    marginBottom: 17,
  },

  pendingTitle: {
    color: C.charcoal,
    fontSize: 12,
    fontWeight: "900",
  },

  pendingText: {
    color: C.secondary,
    fontSize: 10,
    lineHeight: 17,
    marginTop: 5,
  },

  successStoreName: {
    color: C.gold,
    fontSize: 13,
    fontWeight: "900",
    marginBottom: 20,
  },

  textButton: {
    padding: 15,
  },

  textButtonLabel: {
    color: C.secondary,
    fontSize: 12,
    fontWeight: "800",
  },
});
