import { useAuth } from "@/contexts/AuthContext";
import {
    Address,
    deleteAddress,
    getAddresses,
    setDefaultAddress,
} from "@/services/addressService";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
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
  green: "#159B68",
};

export default function AddressesScreen() {
  const { user, loading: authLoading } = useAuth();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyAddress, setBusyAddress] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadAddresses = useCallback(async () => {
    try {
      setError("");
      const result = await getAddresses();
      setAddresses(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your saved addresses.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (authLoading) return;

      if (!user) {
        setAddresses([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      loadAddresses();
    }, [user, authLoading, loadAddresses]),
  );

  const handleRefresh = () => {
    setRefreshing(true);
    loadAddresses();
  };

  const handleSetDefault = async (address: Address) => {
    try {
      setBusyAddress(address.id);
      await setDefaultAddress(address.id);
      await loadAddresses();
    } catch (err) {
      Alert.alert(
        "Unable to update",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setBusyAddress(null);
    }
  };

  const handleDelete = (address: Address) => {
    Alert.alert(
      "Delete Address",
      `Are you sure you want to delete this ${address.type.toLowerCase()} address?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setBusyAddress(address.id);
              await deleteAddress(address.id);
              await loadAddresses();
            } catch (err) {
              Alert.alert(
                "Unable to delete",
                err instanceof Error ? err.message : "Please try again.",
              );
            } finally {
              setBusyAddress(null);
            }
          },
        },
      ],
    );
  };

  const getAddressIcon = (type: Address["type"]) => {
    if (type === "HOME") return "home-outline";
    if (type === "WORK") return "briefcase-outline";
    return "location-outline";
  };

  const getAddressLabel = (address: Address) => {
    if (address.label?.trim()) return address.label;

    if (address.type === "HOME") return "Home";
    if (address.type === "WORK") return "Work";
    return "Other";
  };

  if (authLoading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.loadingText}>Loading saved addresses...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.center}>
        <Ionicons name="location-outline" size={70} color={COLORS.muted} />

        <Text style={styles.emptyTitle}>Sign in required</Text>

        <Text style={styles.emptyText}>
          Please sign in to manage your delivery addresses.
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.primaryButtonText}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={21} color={COLORS.navy} />
          </Pressable>

          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>Delivery Addresses</Text>
            <Text style={styles.headerSubtitle}>
              Manage your saved locations
            </Text>
          </View>
        </View>

        <View style={styles.addressCount}>
          <Ionicons name="location" size={17} color={COLORS.blue} />
          <Text style={styles.addressCountText}>
            {addresses.length} of 10 saved addresses
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.blue}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {error ? (
          <View style={styles.errorCard}>
            <Ionicons
              name="alert-circle-outline"
              size={21}
              color={COLORS.red}
            />
            <View style={styles.errorDetails}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable onPress={loadAddresses}>
                <Text style={styles.retryText}>Try Again</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {addresses.length === 0 && !error ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="location-outline" size={43} color={COLORS.blue} />
            </View>

            <Text style={styles.emptyTitle}>No saved addresses yet</Text>

            <Text style={styles.emptyText}>
              Add your delivery address so MOVO GO can bring your orders right
              to your doorstep.
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={() => router.push("/address/add")}
            >
              <Ionicons name="add" size={20} color={COLORS.white} />
              <Text style={styles.primaryButtonText}>Add First Address</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {addresses.map((address) => {
              const isBusy = busyAddress === address.id;

              return (
                <View key={address.id} style={styles.addressCard}>
                  <View style={styles.cardTop}>
                    <View style={styles.addressIcon}>
                      <Ionicons
                        name={getAddressIcon(address.type)}
                        size={22}
                        color={COLORS.blue}
                      />
                    </View>

                    <View style={styles.addressHeading}>
                      <Text style={styles.addressName}>
                        {getAddressLabel(address)}
                      </Text>

                      <Text style={styles.addressType}>{address.type}</Text>
                    </View>

                    {address.isDefault ? (
                      <View style={styles.defaultBadge}>
                        <Ionicons
                          name="checkmark-circle"
                          size={13}
                          color={COLORS.green}
                        />
                        <Text style={styles.defaultBadgeText}>Default</Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.cardDivider} />

                  <Text style={styles.recipientName}>
                    {address.recipientName}
                  </Text>

                  <View style={styles.detailRow}>
                    <Ionicons
                      name="call-outline"
                      size={15}
                      color={COLORS.muted}
                    />
                    <Text style={styles.detailText}>
                      {address.recipientPhone}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Ionicons
                      name="location-outline"
                      size={15}
                      color={COLORS.muted}
                    />
                    <Text style={styles.detailText}>
                      {address.streetAddress}
                    </Text>
                  </View>

                  {address.barangay ? (
                    <View style={styles.detailRow}>
                      <Ionicons
                        name="map-outline"
                        size={15}
                        color={COLORS.muted}
                      />
                      <Text style={styles.detailText}>
                        Brgy. {address.barangay.name},{" "}
                        {address.barangay.municipality.name},{" "}
                        {address.barangay.municipality.province}
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.missingBarangay}>
                      No barangay selected
                    </Text>
                  )}

                  {address.landmark ? (
                    <View style={styles.detailRow}>
                      <Ionicons
                        name="flag-outline"
                        size={15}
                        color={COLORS.muted}
                      />
                      <Text style={styles.detailText}>
                        Near {address.landmark}
                      </Text>
                    </View>
                  ) : null}

                  <View style={styles.cardActions}>
                    {!address.isDefault ? (
                      <Pressable
                        style={styles.defaultAction}
                        disabled={isBusy}
                        onPress={() => handleSetDefault(address)}
                      >
                        {isBusy ? (
                          <ActivityIndicator size="small" color={COLORS.blue} />
                        ) : (
                          <>
                            <Ionicons
                              name="checkmark-circle-outline"
                              size={17}
                              color={COLORS.blue}
                            />
                            <Text style={styles.defaultActionText}>
                              Set as Default
                            </Text>
                          </>
                        )}
                      </Pressable>
                    ) : (
                      <View style={styles.defaultAction}>
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={17}
                          color={COLORS.green}
                        />
                        <Text style={styles.savedActionText}>
                          Primary delivery address
                        </Text>
                      </View>
                    )}

                    <Pressable
                      style={styles.deleteAction}
                      disabled={isBusy}
                      onPress={() => handleDelete(address)}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={17}
                        color={COLORS.red}
                      />
                      <Text style={styles.deleteActionText}>Delete</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}

            {addresses.length < 10 ? (
              <Pressable
                style={styles.addAnotherButton}
                onPress={() => router.push("/address/add")}
              >
                <Ionicons name="add-circle" size={21} color={COLORS.blue} />
                <Text style={styles.addAnotherText}>Add Another Address</Text>
              </Pressable>
            ) : (
              <Text style={styles.limitText}>
                You have reached the maximum of 10 saved addresses.
              </Text>
            )}
          </>
        )}

        <Text style={styles.footer}>MOVO GO • Local delivery made easy.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  center: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
  },
  loadingText: {
    color: COLORS.muted,
    fontSize: 13,
    marginTop: 12,
  },
  header: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 18,
    paddingTop: 17,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: COLORS.navy,
  },
  headerSubtitle: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 4,
  },
  addressCount: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 16,
    paddingHorizontal: 11,
    paddingVertical: 9,
    backgroundColor: "#EAF2FF",
    borderRadius: 9,
    alignSelf: "flex-start",
  },
  addressCountText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.navy,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  addressCard: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    padding: 16,
    marginBottom: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  addressIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  addressHeading: {
    flex: 1,
    marginLeft: 11,
  },
  addressName: {
    fontSize: 15,
    fontWeight: "900",
    color: COLORS.navy,
  },
  addressType: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 3,
  },
  defaultBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#E8F8F0",
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  defaultBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.green,
  },
  cardDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 14,
  },
  recipientName: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.navy,
    marginBottom: 9,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 8,
  },
  detailText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: "#52647A",
  },
  missingBarangay: {
    fontSize: 11,
    color: COLORS.red,
    marginBottom: 8,
  },
  cardActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 9,
    paddingTop: 13,
  },
  defaultAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 30,
  },
  defaultActionText: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.blue,
  },
  savedActionText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.green,
  },
  deleteAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    padding: 5,
  },
  deleteActionText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.red,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 25,
    alignItems: "center",
    marginTop: 35,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIcon: {
    width: 83,
    height: 83,
    borderRadius: 27,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: "900",
    color: COLORS.navy,
    marginTop: 17,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.muted,
    textAlign: "center",
    marginTop: 9,
    marginBottom: 20,
  },
  primaryButton: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: COLORS.blue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.white,
  },
  addAnotherButton: {
    minHeight: 53,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.blue,
    borderStyle: "dashed",
    borderRadius: 13,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 3,
  },
  addAnotherText: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.blue,
  },
  limitText: {
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 15,
  },
  errorCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#FFF0F0",
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  errorDetails: {
    flex: 1,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.red,
  },
  retryText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.blue,
    marginTop: 8,
  },
  footer: {
    textAlign: "center",
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 25,
  },
});
