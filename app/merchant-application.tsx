import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "../contexts/AuthContext";
import { submitMerchantApplication } from "../services/authService";

const C = {
  navy: "#102A4C",
  blue: "#2878E5",
  orange: "#FF9F43",
  white: "#FFFFFF",
  bg: "#F5F8FC",
  muted: "#8492A6",
  border: "#E7EDF5",
  red: "#D64545",
  green: "#159765",
};

export default function MerchantApplicationScreen() {
  const { user, refreshUser } = useAuth();

  const merchant = user?.merchant;

  const [businessName, setBusinessName] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isPending = merchant?.applicationStatus === "PENDING";
  const isApproved = merchant?.applicationStatus === "APPROVED";
  const isRejected = merchant?.applicationStatus === "REJECTED";

  const handleSubmit = async () => {
    const name = businessName.trim();
    const phone = businessPhone.trim();
    const email = businessEmail.trim();
    const address = businessAddress.trim();

    if (name.length < 2 || name.length > 100) {
      Alert.alert(
        "Invalid Business Name",
        "Business name must be 2–100 characters.",
      );
      return;
    }

    if (address.length < 5 || address.length > 255) {
      Alert.alert("Invalid Address", "Please enter a valid business address.");
      return;
    }

    if (phone && (phone.length < 10 || phone.length > 20)) {
      Alert.alert(
        "Invalid Phone",
        "Please enter a valid business phone number.",
      );
      return;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert("Invalid Email", "Please enter a valid email address.");
      return;
    }

    try {
      setSubmitting(true);

      await submitMerchantApplication({
        businessName: name,
        businessPhone: phone || undefined,
        businessEmail: email || undefined,
        businessAddress: address,
      });

      await refreshUser();

      Alert.alert(
        "Application Submitted",
        "Your merchant application has been submitted successfully. Please wait for admin review.",
        [{ text: "OK", onPress: () => router.back() }],
      );
    } catch (error) {
      Alert.alert(
        "Submission Failed",
        error instanceof Error
          ? error.message
          : "Unable to submit your application. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderField = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    placeholder: string,
    options?: {
      keyboardType?: "default" | "phone-pad" | "email-address";
      required?: boolean;
      multiline?: boolean;
    },
  ) => (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {options?.required ? " *" : " (Optional)"}
      </Text>

      <TextInput
        style={[styles.input, options?.multiline && styles.multilineInput]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        keyboardType={options?.keyboardType || "default"}
        autoCapitalize={
          options?.keyboardType === "email-address" ? "none" : "words"
        }
        multiline={options?.multiline}
        textAlignVertical={options?.multiline ? "top" : "center"}
      />
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.brand}>MOVO GO</Text>
            <Text style={styles.headerCaption}>MERCHANT PROGRAM</Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons name="storefront-outline" size={25} color={C.orange} />
          </View>
        </View>

        <Text style={styles.headerTitle}>Become a Merchant</Text>
        <Text style={styles.headerSubtitle}>
          Bring your business closer to customers in your community.
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {isPending ? (
          <View style={styles.statusCard}>
            <View style={[styles.statusIcon, { backgroundColor: "#FFF3DF" }]}>
              <Ionicons name="time-outline" size={34} color={C.orange} />
            </View>

            <Text style={styles.statusTitle}>Application Pending</Text>
            <Text style={styles.statusDescription}>
              Your application for {merchant?.businessName} is being reviewed.
              You will be able to proceed once an administrator approves it.
            </Text>
          </View>
        ) : isApproved ? (
          <View style={styles.statusCard}>
            <View style={[styles.statusIcon, { backgroundColor: "#E5F7EF" }]}>
              <Ionicons
                name="checkmark-circle-outline"
                size={34}
                color={C.green}
              />
            </View>

            <Text style={styles.statusTitle}>Merchant Approved</Text>
            <Text style={styles.statusDescription}>
              Congratulations! Your merchant application for{" "}
              {merchant?.businessName} has been approved.
            </Text>

            <View style={styles.approvedNote}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color={C.blue}
              />
              <Text style={styles.approvedNoteText}>
                Your store still needs its own admin approval before it can
                become available to customers.
              </Text>
            </View>
          </View>
        ) : (
          <>
            <View style={styles.introCard}>
              <Ionicons
                name="information-circle-outline"
                size={21}
                color={C.blue}
              />
              <Text style={styles.introText}>
                {isRejected
                  ? "Your previous application was not approved. You may update your business information and submit it again."
                  : "Complete the form below to apply using your existing MOVO GO customer account."}
              </Text>
            </View>

            {isRejected && merchant?.rejectionReason ? (
              <View style={styles.rejectionCard}>
                <Text style={styles.rejectionTitle}>
                  Previous Application Feedback
                </Text>
                <Text style={styles.rejectionText}>
                  {merchant.rejectionReason}
                </Text>
              </View>
            ) : null}

            <View style={styles.formCard}>
              <Text style={styles.formTitle}>Business Information</Text>
              <Text style={styles.formSubtitle}>
                Fields marked with * are required.
              </Text>

              {renderField(
                "Business Name",
                businessName,
                setBusinessName,
                "Enter your business name",
                { required: true },
              )}

              {renderField(
                "Business Phone",
                businessPhone,
                setBusinessPhone,
                "Enter business contact number",
                { keyboardType: "phone-pad" },
              )}

              {renderField(
                "Business Email",
                businessEmail,
                setBusinessEmail,
                "Enter business email",
                { keyboardType: "email-address" },
              )}

              {renderField(
                "Business Address",
                businessAddress,
                setBusinessAddress,
                "Enter complete business address",
                { required: true, multiline: true },
              )}

              <View style={styles.accountNote}>
                <Ionicons
                  name="person-circle-outline"
                  size={19}
                  color={C.blue}
                />
                <Text style={styles.accountNoteText}>
                  Your existing customer account will be used. No new account
                  registration is required.
                </Text>
              </View>

              <Text
                style={styles.submitButton}
                onPress={submitting ? undefined : handleSubmit}
              >
                {submitting ? "Submitting..." : "Submit Merchant Application"}
              </Text>

              {submitting ? (
                <ActivityIndicator color={C.blue} style={styles.submitLoader} />
              ) : null}
            </View>
          </>
        )}

        <Text style={styles.footer}>MOVO GO · Local delivery made easy.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: {
    backgroundColor: C.white,
    paddingTop: 20,
    paddingHorizontal: 22,
    paddingBottom: 27,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderBottomWidth: 1,
    borderBottomColor: "#E8EDF3",
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: {
    color: C.navy,
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 2,
  },
  headerCaption: {
    color: C.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 4,
  },
  headerIcon: {
    width: 47,
    height: 47,
    borderRadius: 15,
    backgroundColor: "#F0F4F9",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    color: C.white,
    fontSize: 24,
    fontWeight: "900",
    marginTop: 25,
  },
  headerSubtitle: {
    color: "#C8D7E8",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 7,
  },
  content: { padding: 17, paddingBottom: 35 },
  introCard: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: "#EAF2FF",
    padding: 15,
    borderRadius: 14,
    marginBottom: 15,
  },
  introText: { flex: 1, color: C.navy, fontSize: 11, lineHeight: 18 },
  rejectionCard: {
    backgroundColor: "#FFF0F0",
    borderColor: "#F2DADA",
    borderWidth: 1,
    padding: 15,
    borderRadius: 14,
    marginBottom: 15,
  },
  rejectionTitle: { color: C.red, fontWeight: "900", fontSize: 12 },
  rejectionText: {
    color: "#7D3333",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 7,
  },
  formCard: {
    backgroundColor: C.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    padding: 18,
  },
  formTitle: { color: C.navy, fontSize: 17, fontWeight: "900" },
  formSubtitle: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5,
    marginBottom: 20,
  },
  field: { marginBottom: 16 },
  label: { color: C.navy, fontSize: 11, fontWeight: "800", marginBottom: 8 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    color: C.navy,
    backgroundColor: "#FBFCFE",
    fontSize: 12,
  },
  multilineInput: { minHeight: 85, paddingTop: 13 },
  accountNote: {
    flexDirection: "row",
    gap: 9,
    backgroundColor: "#EAF2FF",
    padding: 12,
    borderRadius: 11,
    marginTop: 3,
    marginBottom: 17,
  },
  accountNoteText: { flex: 1, color: C.navy, fontSize: 10, lineHeight: 16 },
  submitButton: {
    overflow: "hidden",
    backgroundColor: C.blue,
    color: C.white,
    textAlign: "center",
    textAlignVertical: "center",
    paddingVertical: 15,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: "900",
  },
  submitLoader: { marginTop: 12 },
  statusCard: {
    backgroundColor: C.white,
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.border,
  },
  statusIcon: {
    width: 72,
    height: 72,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  statusTitle: {
    color: C.navy,
    fontSize: 19,
    fontWeight: "900",
    marginTop: 17,
  },
  statusDescription: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 9,
  },
  approvedNote: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#EAF2FF",
    padding: 12,
    borderRadius: 12,
    marginTop: 18,
  },
  approvedNoteText: { flex: 1, color: C.navy, fontSize: 10, lineHeight: 16 },
  footer: {
    color: C.muted,
    textAlign: "center",
    fontSize: 10,
    marginTop: 25,
  },
});
