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

const COLORS = {
  navy: "#102A4C",
  blue: "#2878E5",
  white: "#FFFFFF",
  background: "#F5F8FC",
  muted: "#8492A6",
  border: "#E2E9F2",
  red: "#D64545",
};

export default function ChangePasswordScreen() {
  const { changePassword, signOut } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert(
        "Missing information",
        "Please complete all password fields.",
      );
      return;
    }

    if (newPassword.length < 8) {
      Alert.alert(
        "Weak password",
        "Your new password must contain at least 8 characters.",
      );
      return;
    }

    if (newPassword.length > 72) {
      Alert.alert(
        "Password too long",
        "Your new password must not exceed 72 characters.",
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert("Password mismatch", "Your new passwords do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      Alert.alert(
        "Invalid password",
        "Your new password must be different from your temporary password.",
      );
      return;
    }

    try {
      setLoading(true);

      await changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });

      Alert.alert(
        "Password updated",
        "Your password has been changed successfully.",
        [
          {
            text: "Continue",
            onPress: () => router.replace("/merchant"),
          },
        ],
      );
    } catch (error) {
      Alert.alert(
        "Unable to change password",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const renderPasswordInput = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    visible: boolean,
    onToggleVisibility: () => void,
    placeholder: string,
  ) => (
    <>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputContainer}>
        <Ionicons name="lock-closed-outline" size={20} color={COLORS.muted} />
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.muted}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!loading}
        />
        <Pressable onPress={onToggleVisibility} disabled={loading}>
          <Ionicons
            name={visible ? "eye-off-outline" : "eye-outline"}
            size={21}
            color={COLORS.muted}
          />
        </Pressable>
      </View>
    </>
  );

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
        <View style={styles.iconContainer}>
          <Ionicons
            name="shield-checkmark-outline"
            size={34}
            color={COLORS.white}
          />
        </View>

        <Text style={styles.title}>Secure Your Account</Text>
        <Text style={styles.subtitle}>
          Before accessing your Merchant Workspace, please replace your
          temporary password with a new password.
        </Text>

        <View style={styles.form}>
          {renderPasswordInput(
            "Temporary Password",
            currentPassword,
            setCurrentPassword,
            showCurrent,
            () => setShowCurrent(!showCurrent),
            "Enter temporary password",
          )}

          {renderPasswordInput(
            "New Password",
            newPassword,
            setNewPassword,
            showNew,
            () => setShowNew(!showNew),
            "Enter new password",
          )}

          {renderPasswordInput(
            "Confirm New Password",
            confirmPassword,
            setConfirmPassword,
            showConfirm,
            () => setShowConfirm(!showConfirm),
            "Re-enter new password",
          )}

          <View style={styles.requirement}>
            <Ionicons
              name="information-circle-outline"
              size={17}
              color={COLORS.muted}
            />
            <Text style={styles.requirementText}>
              Use at least 8 characters. Your new password must be different
              from your temporary password.
            </Text>
          </View>

          <Pressable
            style={[styles.button, loading && styles.disabledButton]}
            onPress={handleChangePassword}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <Text style={styles.buttonText}>Update Password</Text>
                <Ionicons name="arrow-forward" size={19} color={COLORS.white} />
              </>
            )}
          </Pressable>

          <Pressable
            style={styles.signOutButton}
            onPress={() => {
              Alert.alert(
                "Sign out?",
                "You can sign in again when you are ready to change your password.",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Sign Out",
                    style: "destructive",
                    onPress: () => {
                      void signOut().then(() => router.replace("/login"));
                    },
                  },
                ],
              );
            }}
            disabled={loading}
          >
            <Text style={styles.signOutText}>Sign Out</Text>
          </Pressable>
        </View>

        <Text style={styles.footer}>MOVO • Merchant Workspace</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 25,
    paddingVertical: 45,
  },
  iconContainer: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 22,
  },
  title: {
    fontSize: 26,
    fontWeight: "900",
    color: COLORS.navy,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 9,
    marginBottom: 28,
  },
  form: {
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 22,
    elevation: 3,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.navy,
    marginBottom: 9,
    marginTop: 12,
  },
  inputContainer: {
    height: 53,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: COLORS.navy,
  },
  requirement: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 20,
    marginBottom: 18,
  },
  requirementText: {
    flex: 1,
    fontSize: 11,
    color: COLORS.muted,
    lineHeight: 17,
  },
  button: {
    height: 54,
    backgroundColor: COLORS.blue,
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },
  disabledButton: {
    opacity: 0.7,
  },
  buttonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },
  signOutButton: {
    alignItems: "center",
    marginTop: 20,
    padding: 8,
  },
  signOutText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.muted,
  },
  footer: {
    textAlign: "center",
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 25,
  },
});
