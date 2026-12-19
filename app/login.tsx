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
import { LoginMode, useAuth } from "../contexts/AuthContext";

const COLORS = {
  navy: "#102A4C",
  blue: "#2878E5",
  orange: "#FF9F43",
  white: "#FFFFFF",
  background: "#F5F8FC",
  muted: "#8492A6",
  border: "#E2E9F2",
};

export default function LoginScreen() {
  const { signIn, user } = useAuth();

  const [mode, setMode] = useState<LoginMode>("CUSTOMER");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!identifier.trim() || !password) {
      Alert.alert(
        "Missing information",
        "Please enter your email or phone number and password.",
      );
      return;
    }

    try {
      setLoading(true);

      const authenticatedUser = await signIn(
        {
          identifier: identifier.trim(),
          password,
        },
        mode,
      );

      if (mode === "MERCHANT") {
        if (authenticatedUser.mustChangePassword) {
          router.replace("/change-password" as any);
        } else {
          router.replace("/merchant");
        }
      } else {
        router.replace("/(tabs)");
      }
    } catch (error) {
      Alert.alert(
        "Login failed",
        error instanceof Error
          ? error.message
          : "Unable to login. Please try again.",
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
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
        </Pressable>

        <View style={styles.logoContainer}>
          <View style={styles.logoIcon}>
            <Ionicons name="bicycle" size={34} color={COLORS.white} />
          </View>

          <Text style={styles.logoText}>MOVO</Text>
          <Text style={styles.tagline}>Your town. Your stores. Delivered.</Text>
        </View>

        <View style={styles.formContainer}>
          <Text style={styles.title}>Welcome back!</Text>
          <Text style={styles.subtitle}>Choose how you want to sign in.</Text>

          <View style={styles.modeSelector}>
            <Pressable
              style={[
                styles.modeButton,
                mode === "CUSTOMER" && styles.modeButtonActive,
              ]}
              onPress={() => setMode("CUSTOMER")}
              disabled={loading}
            >
              <Ionicons
                name="person-outline"
                size={19}
                color={mode === "CUSTOMER" ? COLORS.white : COLORS.muted}
              />
              <Text
                style={[
                  styles.modeText,
                  mode === "CUSTOMER" && styles.modeTextActive,
                ]}
              >
                Customer
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.modeButton,
                mode === "MERCHANT" && styles.modeButtonActive,
              ]}
              onPress={() => setMode("MERCHANT")}
              disabled={loading}
            >
              <Ionicons
                name="storefront-outline"
                size={19}
                color={mode === "MERCHANT" ? COLORS.white : COLORS.muted}
              />
              <Text
                style={[
                  styles.modeText,
                  mode === "MERCHANT" && styles.modeTextActive,
                ]}
              >
                Merchant
              </Text>
            </Pressable>
          </View>

          <Text style={styles.subtitle}>
            {mode === "CUSTOMER"
              ? "Sign in to continue shopping with MOVO."
              : "Sign in to manage your store or staff operations."}
          </Text>

          <Text style={styles.label}>Email or Phone Number</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="person-outline" size={20} color={COLORS.muted} />
            <TextInput
              style={styles.input}
              placeholder="Enter email or phone number"
              placeholderTextColor={COLORS.muted}
              value={identifier}
              onChangeText={setIdentifier}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />
          </View>

          <Text style={styles.label}>Password</Text>
          <View style={styles.inputContainer}>
            <Ionicons
              name="lock-closed-outline"
              size={20}
              color={COLORS.muted}
            />
            <TextInput
              style={styles.input}
              placeholder="Enter your password"
              placeholderTextColor={COLORS.muted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              editable={!loading}
            />
            <Pressable
              onPress={() => setShowPassword(!showPassword)}
              disabled={loading}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={21}
                color={COLORS.muted}
              />
            </Pressable>
          </View>

          <Pressable
            style={[styles.loginButton, loading && styles.disabledButton]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <Text style={styles.loginButtonText}>
                  Sign In as {mode === "CUSTOMER" ? "Customer" : "Merchant"}
                </Text>
                <Ionicons name="arrow-forward" size={20} color={COLORS.white} />
              </>
            )}
          </Pressable>

          {mode === "CUSTOMER" && (
            <View style={styles.registerContainer}>
              <Text style={styles.registerText}>Don't have an account? </Text>
              <Pressable onPress={() => router.push("/register")}>
                <Text style={styles.registerLink}>Create Account</Text>
              </Pressable>
            </View>
          )}
        </View>

        <Text style={styles.footer}>MOVO • Local delivery made easy.</Text>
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
    paddingHorizontal: 25,
    paddingTop: 110,
    paddingBottom: 35,
    justifyContent: "center",
  },
  backButton: {
    position: "absolute",
    top: 55,
    left: 25,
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
    marginBottom: 38,
  },
  logoIcon: {
    width: 66,
    height: 66,
    borderRadius: 21,
    backgroundColor: COLORS.navy,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  logoText: {
    fontSize: 31,
    fontWeight: "900",
    color: COLORS.navy,
    letterSpacing: 1,
  },
  tagline: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 5,
  },
  formContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 23,
    elevation: 3,
  },
  title: {
    fontSize: 25,
    fontWeight: "900",
    color: COLORS.navy,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 7,
    marginBottom: 20,
    lineHeight: 20,
  },
  modeSelector: {
    flexDirection: "row",
    padding: 5,
    backgroundColor: COLORS.background,
    borderRadius: 14,
    marginBottom: 18,
    gap: 6,
  },
  modeButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  modeButtonActive: {
    backgroundColor: COLORS.navy,
  },
  modeText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.muted,
  },
  modeTextActive: {
    color: COLORS.white,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.navy,
    marginBottom: 9,
  },
  inputContainer: {
    height: 53,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: COLORS.navy,
  },
  loginButton: {
    height: 54,
    backgroundColor: COLORS.blue,
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    marginTop: 7,
  },
  disabledButton: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },
  registerContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 23,
    flexWrap: "wrap",
  },
  registerText: {
    fontSize: 13,
    color: COLORS.muted,
  },
  registerLink: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.blue,
  },
  footer: {
    textAlign: "center",
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 28,
  },
});
