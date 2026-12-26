import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { useAuth } from "../contexts/AuthContext";

const C = {
  navy: "#102A4C",
  blue: "#2878E5",
  white: "#FFFFFF",
  bg: "#F5F8FC",
  muted: "#8492A6",
  border: "#E2E9F2",
  red: "#D64545",
};

export default function DeleteAccountScreen() {
  const { deleteAccount, user } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleDeleteAccount = () => {
    if (
      user?.merchant?.applicationStatus === "PENDING" ||
      user?.merchant?.applicationStatus === "APPROVED"
    ) {
      Alert.alert(
        "Merchant Account Restriction",
        "Please resolve or close your merchant account before deleting your customer account.",
      );
      return;
    }
    if (!currentPassword.trim()) {
      Alert.alert("Required", "Please enter your current password.");
      return;
    }

    if (confirmation !== "DELETE") {
      Alert.alert(
        "Confirmation required",
        "Please type DELETE exactly to confirm.",
      );
      return;
    }

    Alert.alert(
      "Permanently Delete Account?",
      "This action cannot be undone. Your account will be deactivated and personal information will be anonymized. Historical transaction records may be retained.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Account",
          style: "destructive",
          onPress: () => {
            void submitDeletion();
          },
        },
      ],
    );
  };

  const submitDeletion = async () => {
    try {
      setLoading(true);

      await deleteAccount({
        currentPassword,
        confirmation: "DELETE",
      });

      Alert.alert(
        "Account Deleted",
        "Your MOVO customer account has been successfully deleted.",
        [
          {
            text: "Continue",
            onPress: () => router.replace("/login"),
          },
        ],
      );
    } catch (error) {
      Alert.alert(
        "Unable to Delete Account",
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
          disabled={loading}
        >
          <Ionicons name="arrow-back" size={22} color={C.navy} />
          <Text style={styles.backText}>Back to Account</Text>
        </Pressable>

        <View style={styles.iconContainer}>
          <Ionicons name="person-remove-outline" size={36} color={C.red} />
        </View>

        <Text style={styles.title}>Delete Your Account</Text>
        <Text style={styles.subtitle}>
          We're sorry to see you go. Please review the information below before
          continuing.
        </Text>

        <View style={styles.warningCard}>
          <Ionicons name="warning-outline" size={23} color={C.red} />
          <View style={styles.warningContent}>
            <Text style={styles.warningTitle}>This action is permanent</Text>
            <Text style={styles.warningText}>
              Your account will be deactivated and personal information
              anonymized. Historical order and accounting records may be
              retained where required.
            </Text>
          </View>
        </View>

        <View style={styles.form}>
          <Text style={styles.sectionTitle}>Confirm Your Identity</Text>
          <Text style={styles.description}>
            Enter your current password and type DELETE to confirm your request.
          </Text>

          <Text style={styles.label}>Current Password</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed-outline" size={20} color={C.muted} />
            <TextInput
              style={styles.input}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder="Enter current password"
              placeholderTextColor={C.muted}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />
            <Pressable
              onPress={() => setShowPassword(!showPassword)}
              disabled={loading}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={21}
                color={C.muted}
              />
            </Pressable>
          </View>

          <Text style={styles.label}>Type DELETE to Confirm</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="alert-circle-outline" size={20} color={C.red} />
            <TextInput
              style={styles.input}
              value={confirmation}
              onChangeText={setConfirmation}
              placeholder="Type DELETE"
              placeholderTextColor={C.muted}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!loading}
            />
          </View>

          <Pressable
            style={[styles.deleteButton, loading && styles.disabledButton]}
            onPress={handleDeleteAccount}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={C.white} />
            ) : (
              <>
                <Ionicons name="trash-outline" size={19} color={C.white} />
                <Text style={styles.deleteButtonText}>
                  Permanently Delete Account
                </Text>
              </>
            )}
          </Pressable>

          <Pressable
            style={styles.cancelButton}
            onPress={() => router.back()}
            disabled={loading}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>

        <Text style={styles.footer}>MOVO · Local delivery made easy.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.bg,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 25,
    paddingBottom: 40,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 28,
  },
  backText: {
    color: C.navy,
    fontSize: 13,
    fontWeight: "700",
  },
  iconContainer: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: "#FCEBEC",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 18,
  },
  title: {
    color: C.navy,
    fontSize: 24,
    fontWeight: "900",
    textAlign: "center",
  },
  subtitle: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 9,
    marginBottom: 22,
  },
  warningCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: "#FFF1F1",
    borderColor: "#F3D1D1",
    borderWidth: 1,
    borderRadius: 15,
    padding: 15,
    marginBottom: 20,
  },
  warningContent: {
    flex: 1,
  },
  warningTitle: {
    color: C.red,
    fontSize: 13,
    fontWeight: "900",
    marginBottom: 5,
  },
  warningText: {
    color: "#7D4444",
    fontSize: 11,
    lineHeight: 17,
  },
  form: {
    backgroundColor: C.white,
    borderRadius: 19,
    padding: 20,
    elevation: 2,
  },
  sectionTitle: {
    color: C.navy,
    fontSize: 16,
    fontWeight: "900",
  },
  description: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 6,
    marginBottom: 12,
  },
  label: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 15,
    marginBottom: 8,
  },
  inputContainer: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: {
    flex: 1,
    color: C.navy,
    fontSize: 13,
    paddingVertical: 12,
  },
  deleteButton: {
    minHeight: 52,
    backgroundColor: C.red,
    borderRadius: 13,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
    marginTop: 25,
    paddingHorizontal: 12,
  },
  deleteButtonText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "900",
  },
  disabledButton: {
    opacity: 0.65,
  },
  cancelButton: {
    alignItems: "center",
    padding: 14,
    marginTop: 7,
  },
  cancelText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  footer: {
    color: C.muted,
    fontSize: 10,
    textAlign: "center",
    marginTop: 25,
  },
});
