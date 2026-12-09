import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAuth } from "../../contexts/AuthContext";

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

export default function AccountScreen() {
  const { user, loading, signOut, refreshUser } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshUser();
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to logout from MOVO GO?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          try {
            await signOut();
          } catch {
            Alert.alert("Error", "Unable to logout. Please try again.");
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.loadingText}>Loading your account...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.guestContainer}>
        <View style={styles.guestIcon}>
          <Ionicons name="person-outline" size={42} color={COLORS.blue} />
        </View>

        <Text style={styles.title}>Welcome to MOVO GO!</Text>
        <Text style={styles.subtitle}>
          Sign in or create an account to manage your orders and enjoy
          convenient local delivery.
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.primaryButtonText}>Sign In</Text>
          <Ionicons name="arrow-forward" size={19} color={COLORS.white} />
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => router.push("/register")}
        >
          <Text style={styles.secondaryButtonText}>Create Account</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={COLORS.blue}
        />
      }
    >
      <Text style={styles.pageTitle}>My Account</Text>
      <Text style={styles.pageSubtitle}>Manage your personal information.</Text>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {user.firstName.charAt(0).toUpperCase()}
          </Text>
        </View>

        <Text style={styles.userName}>
          {user.firstName} {user.lastName}
        </Text>

        <Text style={styles.userRole}>MOVO GO Customer</Text>

        <View style={styles.statusBadge}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>{user.status}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Personal Information</Text>
      <Pressable
        style={styles.addressMenu}
        onPress={() => router.push("/addresses")}
      >
        <View style={styles.addressMenuIcon}>
          <Ionicons name="location-outline" size={21} color={COLORS.blue} />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.addressMenuTitle}>My Delivery Addresses</Text>
          <Text style={styles.addressMenuSubtitle}>
            Manage your saved delivery locations
          </Text>
        </View>

        <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
      </Pressable>

      <View style={styles.infoCard}>
        <InfoRow
          icon="person-outline"
          label="Full Name"
          value={`${user.firstName} ${user.lastName}`}
        />

        <InfoRow icon="call-outline" label="Phone Number" value={user.phone} />

        <InfoRow
          icon="mail-outline"
          label="Email Address"
          value={user.email || "Not provided"}
        />

        <InfoRow
          icon="shield-checkmark-outline"
          label="Account Type"
          value="Customer"
          last
        />
      </View>

      <Pressable style={styles.logoutButton} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color={COLORS.red} />
        <Text style={styles.logoutText}>Logout</Text>
      </Pressable>

      <Text style={styles.footer}>MOVO GO • Local delivery made easy.</Text>
    </ScrollView>
  );
}

function InfoRow({
  icon,
  label,
  value,
  last = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={20} color={COLORS.blue} />
      </View>

      <View style={styles.infoDetails}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 22,
    paddingTop: 35,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.muted,
    fontSize: 13,
  },
  guestContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
  },
  guestIcon: {
    width: 90,
    height: 90,
    borderRadius: 30,
    backgroundColor: "#E8F1FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 22,
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    color: COLORS.navy,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: "center",
    lineHeight: 21,
    marginTop: 10,
    marginBottom: 27,
  },
  primaryButton: {
    height: 53,
    width: "100%",
    backgroundColor: COLORS.blue,
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },
  secondaryButton: {
    height: 53,
    width: "100%",
    borderWidth: 1,
    borderColor: COLORS.blue,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 12,
  },
  secondaryButtonText: {
    color: COLORS.blue,
    fontSize: 14,
    fontWeight: "800",
  },
  pageTitle: {
    fontSize: 27,
    fontWeight: "900",
    color: COLORS.navy,
  },
  pageSubtitle: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 5,
    marginBottom: 22,
  },
  profileCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 22,
    padding: 24,
    alignItems: "center",
    marginBottom: 27,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 25,
    backgroundColor: COLORS.orange,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 13,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: "900",
    color: COLORS.navy,
  },
  userName: {
    fontSize: 21,
    fontWeight: "900",
    color: COLORS.white,
  },
  userRole: {
    fontSize: 12,
    color: "#C5D5E9",
    marginTop: 5,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF20",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 13,
    gap: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#67D69A",
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.white,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.navy,
    marginBottom: 12,
  },
  infoCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    paddingHorizontal: 16,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    gap: 13,
  },
  infoRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  infoIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#EAF2FF",
    justifyContent: "center",
    alignItems: "center",
  },
  infoDetails: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 11,
    color: COLORS.muted,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.navy,
    marginTop: 4,
  },
  logoutButton: {
    height: 53,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: "#F2DADA",
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
    marginTop: 25,
  },
  logoutText: {
    color: COLORS.red,
    fontSize: 14,
    fontWeight: "800",
  },
  footer: {
    textAlign: "center",
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 27,
  },
  addressMenu: {
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 20,
  },
  addressMenuIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: "#EAF2FF",
    justifyContent: "center",
    alignItems: "center",
  },
  addressMenuTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.navy,
  },
  addressMenuSubtitle: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 4,
  },
});
