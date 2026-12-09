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
  orange: "#FF9F43",
  white: "#FFFFFF",
  background: "#F5F8FC",
  muted: "#8492A6",
  border: "#E2E9F2",
};

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!firstName.trim() || !lastName.trim() || !phone.trim() || !password) {
      Alert.alert(
        "Missing information",
        "Please complete all required fields.",
      );
      return;
    }

    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      Alert.alert(
        "Invalid name",
        "First name and last name must have at least 2 characters.",
      );
      return;
    }

    if (phone.trim().length < 10 || phone.trim().length > 20) {
      Alert.alert("Invalid phone number", "Please enter a valid phone number.");
      return;
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert("Invalid email", "Please enter a valid email address.");
      return;
    }

    if (password.length < 8 || password.length > 72) {
      Alert.alert(
        "Invalid password",
        "Password must contain 8 to 72 characters.",
      );
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert("Password mismatch", "Your passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      await signUp({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        password,
      });

      Alert.alert(
        "Welcome to MOVO GO!",
        "Your account has been created successfully.",
        [
          {
            text: "Continue",
            onPress: () => router.replace("/(tabs)"),
          },
        ],
      );
    } catch (error) {
      Alert.alert(
        "Registration failed",
        error instanceof Error
          ? error.message
          : "Unable to create your account. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
        </Pressable>

        <View style={styles.logoContainer}>
          <View style={styles.logoIcon}>
            <Ionicons name="bicycle" size={32} color={COLORS.white} />
          </View>

          <Text style={styles.logoText}>
            MOVO <Text style={styles.logoAccent}>GO</Text>
          </Text>
          <Text style={styles.tagline}>Your town. Your stores. Delivered.</Text>
        </View>

        <View style={styles.formContainer}>
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>
            Join MOVO GO and enjoy convenient local shopping.
          </Text>

          <Text style={styles.label}>First Name *</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="person-outline" size={19} color={COLORS.muted} />
            <TextInput
              style={styles.input}
              placeholder="Enter your first name"
              placeholderTextColor={COLORS.muted}
              value={firstName}
              onChangeText={setFirstName}
              autoCapitalize="words"
              editable={!loading}
            />
          </View>

          <Text style={styles.label}>Last Name *</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="person-outline" size={19} color={COLORS.muted} />
            <TextInput
              style={styles.input}
              placeholder="Enter your last name"
              placeholderTextColor={COLORS.muted}
              value={lastName}
              onChangeText={setLastName}
              autoCapitalize="words"
              editable={!loading}
            />
          </View>

          <Text style={styles.label}>Phone Number *</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="call-outline" size={19} color={COLORS.muted} />
            <TextInput
              style={styles.input}
              placeholder="09XXXXXXXXX"
              placeholderTextColor={COLORS.muted}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              editable={!loading}
            />
          </View>

          <Text style={styles.label}>Email Address (Optional)</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="mail-outline" size={19} color={COLORS.muted} />
            <TextInput
              style={styles.input}
              placeholder="Enter your email"
              placeholderTextColor={COLORS.muted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />
          </View>

          <Text style={styles.label}>Password *</Text>
          <View style={styles.inputContainer}>
            <Ionicons
              name="lock-closed-outline"
              size={19}
              color={COLORS.muted}
            />
            <TextInput
              style={styles.input}
              placeholder="At least 8 characters"
              placeholderTextColor={COLORS.muted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              editable={!loading}
            />
            <Pressable onPress={() => setShowPassword(!showPassword)}>
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={21}
                color={COLORS.muted}
              />
            </Pressable>
          </View>

          <Text style={styles.label}>Confirm Password *</Text>
          <View style={styles.inputContainer}>
            <Ionicons
              name="lock-closed-outline"
              size={19}
              color={COLORS.muted}
            />
            <TextInput
              style={styles.input}
              placeholder="Re-enter your password"
              placeholderTextColor={COLORS.muted}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              editable={!loading}
            />
            <Pressable
              onPress={() => setShowConfirmPassword(!showConfirmPassword)}
            >
              <Ionicons
                name={showConfirmPassword ? "eye-off-outline" : "eye-outline"}
                size={21}
                color={COLORS.muted}
              />
            </Pressable>
          </View>

          <Pressable
            style={[styles.registerButton, loading && styles.disabledButton]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <Text style={styles.registerButtonText}>Create Account</Text>
                <Ionicons name="arrow-forward" size={20} color={COLORS.white} />
              </>
            )}
          </Pressable>

          <View style={styles.loginContainer}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <Pressable onPress={() => router.replace("/login")}>
              <Text style={styles.loginLink}>Sign In</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.footer}>MOVO GO • Local delivery made easy.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 23,
    paddingTop: 65,
    paddingBottom: 45,
  },
  backButton: {
    position: "absolute",
    top: 15,
    left: 23,
    zIndex: 1,
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    justifyContent: "center",
    alignItems: "center",
    elevation: 2,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 27,
  },
  logoIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: COLORS.navy,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 9,
  },
  logoText: {
    fontSize: 28,
    fontWeight: "900",
    color: COLORS.navy,
    letterSpacing: 1,
  },
  logoAccent: {
    color: COLORS.blue,
  },
  tagline: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 4,
  },
  formContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 23,
    padding: 21,
    elevation: 3,
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    color: COLORS.navy,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 6,
    marginBottom: 22,
    lineHeight: 19,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.navy,
    marginBottom: 8,
  },
  inputContainer: {
    height: 50,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 9,
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: COLORS.navy,
  },
  registerButton: {
    height: 53,
    backgroundColor: COLORS.blue,
    borderRadius: 13,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    marginTop: 7,
  },
  disabledButton: {
    opacity: 0.7,
  },
  registerButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },
  loginContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 21,
    flexWrap: "wrap",
  },
  loginText: {
    fontSize: 12,
    color: COLORS.muted,
  },
  loginLink: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.blue,
  },
  footer: {
    textAlign: "center",
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 24,
  },
});
