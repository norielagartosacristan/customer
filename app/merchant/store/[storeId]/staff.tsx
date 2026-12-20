import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { useAuth } from "../../../../contexts/AuthContext";
import { getMerchantAccess } from "../../../../services/merchantAccessService";
import {
    createMerchantStaff,
    getMerchantStaff,
    resendMerchantStaffInvitation,
    STAFF_PERMISSIONS,
    updateMerchantStaffPermissions,
    updateMerchantStaffStatus,
    type CreateStaffInput,
    type MerchantStaff,
    type StaffAccountType,
    type StaffPermission,
} from "../../../../services/merchantStaffService";

const C = {
  navy: "#102A4C",
  blue: "#2878E5",
  orange: "#FF9F43",
  white: "#FFFFFF",
  bg: "#F5F8FC",
  muted: "#8492A6",
  border: "#E7EDF5",
  green: "#16865B",
  red: "#D64545",
};

const PERMISSION_GROUPS: {
  title: string;
  permissions: StaffPermission[];
}[] = [
  {
    title: "Orders",
    permissions: [
      "ORDERS_VIEW",
      "ORDERS_ACCEPT",
      "ORDERS_REJECT",
      "ORDERS_UPDATE_STATUS",
      "ORDERS_CANCEL",
    ],
  },
  {
    title: "Products",
    permissions: [
      "PRODUCTS_VIEW",
      "PRODUCTS_CREATE",
      "PRODUCTS_UPDATE",
      "PRODUCTS_DELETE",
    ],
  },
  {
    title: "Inventory",
    permissions: ["INVENTORY_VIEW", "INVENTORY_MANAGE"],
  },
  {
    title: "Reports",
    permissions: ["REPORTS_VIEW"],
  },
];

const PERMISSION_LABELS: Record<StaffPermission, string> = {
  ORDERS_VIEW: "View Orders",
  ORDERS_ACCEPT: "Accept Orders",
  ORDERS_REJECT: "Reject Orders",
  ORDERS_UPDATE_STATUS: "Update Order Status",
  ORDERS_CANCEL: "Cancel Orders",
  PRODUCTS_VIEW: "View Products",
  PRODUCTS_CREATE: "Create Products",
  PRODUCTS_UPDATE: "Update Products",
  PRODUCTS_DELETE: "Delete Products",
  INVENTORY_VIEW: "View Inventory",
  INVENTORY_MANAGE: "Manage Inventory",
  REPORTS_VIEW: "View Reports",
};

type FormState = {
  accountType: StaffAccountType;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  permissions: StaffPermission[];
};

const EMPTY_FORM: FormState = {
  accountType: "NEW",
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  permissions: [],
};

function getInvitationStatus(member: MerchantStaff): string {
  const invitation = member.invitations?.[0];

  if (invitation?.acceptedAt) return "Accepted";
  if (member.user.status === "ACTIVE") return "Existing Account";
  if (invitation?.sentAt) return "Invitation Sent";
  if (invitation?.revokedAt) return "Revoked";

  return "Pending Invitation";
}

function getPermissionNames(member: MerchantStaff): StaffPermission[] {
  return member.permissions.map((item) => item.permission);
}

function formatDate(value?: string | null): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function MerchantStaffScreen() {
  const { storeId } = useLocalSearchParams<{ storeId: string }>();
  const { user } = useAuth();

  const [staff, setStaff] = useState<MerchantStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const [editingMember, setEditingMember] = useState<MerchantStaff | null>(
    null,
  );

  const loadStaff = useCallback(
    async (isRefresh = false) => {
      if (!user || !storeId) {
        setError("Store information is unavailable.");
        setLoading(false);
        setRefreshing(false);
        return;
      }

      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError("");

        const access = await getMerchantAccess(user);

        if (access.mode !== "OWNER") {
          throw new Error("Only the store owner can manage staff.");
        }

        const ownsStore = access.stores.some((item) => item.id === storeId);

        if (!ownsStore) {
          throw new Error("You do not have access to this store.");
        }

        const result = await getMerchantStaff(storeId);
        setStaff(result);
      } catch (err) {
        setStaff([]);
        setError(
          err instanceof Error ? err.message : "Unable to load store staff.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, storeId],
  );

  useFocusEffect(
    useCallback(() => {
      loadStaff();
    }, [loadStaff]),
  );

  const openAddModal = () => {
    setEditingMember(null);
    setForm(EMPTY_FORM);
    setModalVisible(true);
  };

  const openEditPermissions = (member: MerchantStaff) => {
    setEditingMember(member);
    setForm({
      ...EMPTY_FORM,
      permissions: getPermissionNames(member),
    });
    setModalVisible(true);
  };

  const closeModal = () => {
    if (submitting) return;

    setModalVisible(false);
    setEditingMember(null);
    setForm(EMPTY_FORM);
  };

  const togglePermission = (permission: StaffPermission) => {
    setForm((current) => ({
      ...current,
      permissions: current.permissions.includes(permission)
        ? current.permissions.filter((item) => item !== permission)
        : [...current.permissions, permission],
    }));
  };

  const selectAllPermissions = () => {
    setForm((current) => ({
      ...current,
      permissions:
        current.permissions.length === STAFF_PERMISSIONS.length
          ? []
          : [...STAFF_PERMISSIONS],
    }));
  };

  const handleSave = async () => {
    if (!storeId) return;

    if (editingMember) {
      try {
        setSubmitting(true);

        await updateMerchantStaffPermissions(
          storeId,
          editingMember.id,
          form.permissions,
        );

        setModalVisible(false);
        setEditingMember(null);
        setForm(EMPTY_FORM);

        Alert.alert("Success", "Staff permissions updated.");
        await loadStaff();
      } catch (err) {
        Alert.alert(
          "Unable to update permissions",
          err instanceof Error ? err.message : "Please try again.",
        );
      } finally {
        setSubmitting(false);
      }

      return;
    }

    const phone = form.phone.trim();

    if (!phone) {
      Alert.alert("Required Field", "Please enter the phone number.");
      return;
    }

    if (form.accountType === "NEW") {
      if (!form.firstName.trim() || !form.lastName.trim()) {
        Alert.alert("Required Fields", "Please enter the staff name.");
        return;
      }

      if (!form.email.trim()) {
        Alert.alert("Required Field", "Please enter the email address.");
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        Alert.alert("Invalid Email", "Please enter a valid email address.");
        return;
      }
    }

    const input: CreateStaffInput = {
      accountType: form.accountType,
      phone,
      permissions: form.permissions,
      ...(form.accountType === "NEW"
        ? {
            firstName: form.firstName.trim(),
            lastName: form.lastName.trim(),
            email: form.email.trim().toLowerCase(),
          }
        : {}),
    };

    try {
      setSubmitting(true);

      const result = await createMerchantStaff(storeId, input);

      setModalVisible(false);
      setForm(EMPTY_FORM);

      if (result.accountType === "NEW") {
        Alert.alert(
          result.invitation?.status === "SENT"
            ? "Staff Added"
            : "Staff Added - Email Failed",
          result.invitation?.status === "SENT"
            ? "The invitation email has been sent. The staff member can create a password using the invitation link."
            : "The staff account was created, but the invitation email could not be sent. You can resend the invitation from the staff list.",
        );
      } else {
        Alert.alert(
          "Staff Assigned",
          "The existing customer account has been assigned to this store.",
        );
      }

      await loadStaff();
    } catch (err) {
      Alert.alert(
        "Unable to Add Staff",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendInvitation = async (member: MerchantStaff) => {
    if (!storeId) return;

    Alert.alert(
      "Resend Invitation",
      `Send a new invitation to ${member.user.email || member.user.phone}? The previous invitation link will no longer work.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Resend",
          onPress: async () => {
            try {
              setResendingId(member.id);

              await resendMerchantStaffInvitation(storeId, member.id);

              Alert.alert(
                "Invitation Sent",
                "A new staff invitation email has been sent.",
              );

              await loadStaff(true);
            } catch (err) {
              Alert.alert(
                "Unable to Send Invitation",
                err instanceof Error ? err.message : "Please try again.",
              );

              await loadStaff(true);
            } finally {
              setResendingId(null);
            }
          },
        },
      ],
    );
  };

  const handleToggleStatus = (member: MerchantStaff) => {
    if (!storeId) return;

    const nextStatus = member.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    Alert.alert(
      nextStatus === "ACTIVE" ? "Activate Staff" : "Deactivate Staff",
      `Are you sure you want to ${nextStatus.toLowerCase()} ${member.user.firstName} ${member.user.lastName}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: nextStatus === "ACTIVE" ? "Activate" : "Deactivate",
          style: nextStatus === "ACTIVE" ? "default" : "destructive",
          onPress: async () => {
            try {
              setUpdatingId(member.id);

              await updateMerchantStaffStatus(storeId, member.id, nextStatus);

              await loadStaff(true);
            } catch (err) {
              Alert.alert(
                "Unable to Update Staff",
                err instanceof Error ? err.message : "Please try again.",
              );
            } finally {
              setUpdatingId(null);
            }
          },
        },
      ],
    );
  };

  const renderStaff = ({ item }: { item: MerchantStaff }) => {
    const invitationStatus = getInvitationStatus(item);
    const isActive = item.status === "ACTIVE";
    const isPendingAccount = item.user.status !== "ACTIVE";
    const isResending = resendingId === item.id;
    const isUpdating = updatingId === item.id;

    return (
      <View style={styles.staffCard}>
        <View style={styles.staffTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {item.user.firstName?.charAt(0).toUpperCase()}
              {item.user.lastName?.charAt(0).toUpperCase()}
            </Text>
          </View>

          <View style={styles.staffInfo}>
            <Text style={styles.staffName}>
              {item.user.firstName} {item.user.lastName}
            </Text>

            <Text style={styles.staffContact}>
              {item.user.email || item.user.phone}
            </Text>

            <Text style={styles.staffPhone}>{item.user.phone}</Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              isActive ? styles.activeBadge : styles.inactiveBadge,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                isActive ? styles.activeText : styles.inactiveText,
              ]}
            >
              {isActive ? "ACTIVE" : "INACTIVE"}
            </Text>
          </View>
        </View>

        <View style={styles.invitationRow}>
          <Ionicons name="mail-outline" size={15} color={C.muted} />
          <Text style={styles.invitationText}>{invitationStatus}</Text>
        </View>

        {item.invitations?.[0]?.expiresAt && isPendingAccount && (
          <Text style={styles.expiryText}>
            Expires: {formatDate(item.invitations[0].expiresAt)}
          </Text>
        )}

        <View style={styles.permissionSummary}>
          <Text style={styles.permissionHeading}>Assigned Permissions</Text>

          <Text style={styles.permissionValue}>
            {item.permissions.length === 0
              ? "No permissions assigned"
              : `${item.permissions.length} permission(s) assigned`}
          </Text>
        </View>

        <View style={styles.actionRow}>
          <Pressable
            style={styles.secondaryAction}
            onPress={() => openEditPermissions(item)}
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={15}
              color={C.blue}
            />
            <Text style={styles.secondaryActionText}>Permissions</Text>
          </Pressable>

          {isPendingAccount && isActive && (
            <Pressable
              style={styles.secondaryAction}
              disabled={isResending}
              onPress={() => handleResendInvitation(item)}
            >
              {isResending ? (
                <ActivityIndicator size="small" color={C.blue} />
              ) : (
                <Ionicons name="send-outline" size={15} color={C.blue} />
              )}

              <Text style={styles.secondaryActionText}>
                {isResending ? "Sending" : "Resend"}
              </Text>
            </Pressable>
          )}

          <Pressable
            style={[
              styles.statusAction,
              isActive ? styles.deactivateAction : styles.activateAction,
            ]}
            disabled={isUpdating}
            onPress={() => handleToggleStatus(item)}
          >
            {isUpdating ? (
              <ActivityIndicator
                size="small"
                color={isActive ? C.red : C.green}
              />
            ) : (
              <>
                <Ionicons
                  name={
                    isActive
                      ? "pause-circle-outline"
                      : "checkmark-circle-outline"
                  }
                  size={15}
                  color={isActive ? C.red : C.green}
                />
                <Text
                  style={[
                    styles.statusActionText,
                    isActive ? styles.deactivateText : styles.activateText,
                  ]}
                >
                  {isActive ? "Deactivate" : "Activate"}
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.blue} />
        <Text style={styles.muted}>Loading staff...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={44} color={C.red} />

        <Text style={styles.errorTitle}>Unable to Open Staff Management</Text>

        <Text style={styles.errorText}>{error}</Text>

        <Pressable style={styles.primaryButton} onPress={() => router.back()}>
          <Text style={styles.primaryButtonText}>Go Back</Text>
        </Pressable>

        <Pressable style={styles.retryButton} onPress={() => loadStaff()}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={21} color={C.white} />
          </Pressable>

          <Text style={styles.headerCaption}>MOVO MERCHANT</Text>

          <View style={{ width: 40 }} />
        </View>

        <Text style={styles.heading}>Staff Management</Text>

        <Text style={styles.subheading}>
          Manage your store team and access permissions.
        </Text>
      </View>

      <FlatList
        data={staff}
        keyExtractor={(item) => item.id}
        renderItem={renderStaff}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadStaff(true)}
            tintColor={C.blue}
          />
        }
        ListHeaderComponent={
          <>
            <View style={styles.summary}>
              <View style={styles.summaryIcon}>
                <Ionicons name="people-outline" size={25} color={C.blue} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.summaryNumber}>{staff.length}</Text>
                <Text style={styles.summaryLabel}>Total Staff Members</Text>
              </View>

              <Pressable style={styles.addButton} onPress={openAddModal}>
                <Ionicons name="add" size={18} color={C.white} />
                <Text style={styles.addButtonText}>Add Staff</Text>
              </Pressable>
            </View>

            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>Store Team</Text>
              <Text style={styles.listCount}>{staff.length} member(s)</Text>
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={48} color={C.muted} />

            <Text style={styles.emptyTitle}>No Staff Members Yet</Text>

            <Text style={styles.emptyText}>
              Add your first staff member to help manage store operations.
            </Text>

            <Pressable style={styles.emptyAddButton} onPress={openAddModal}>
              <Ionicons name="add-circle-outline" size={19} color={C.blue} />
              <Text style={styles.emptyAddButtonText}>
                Add Your First Staff
              </Text>
            </Pressable>
          </View>
        }
      />

      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={styles.modalScreen}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>
                {editingMember ? "Edit Permissions" : "Add Staff Member"}
              </Text>

              <Text style={styles.modalSubtitle}>
                {editingMember
                  ? `${editingMember.user.firstName} ${editingMember.user.lastName}`
                  : "Create a new staff account or assign an existing customer."}
              </Text>
            </View>

            <Pressable
              style={styles.closeButton}
              disabled={submitting}
              onPress={closeModal}
            >
              <Ionicons name="close" size={22} color={C.navy} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {!editingMember && (
              <>
                <Text style={styles.inputLabel}>Account Type</Text>

                <View style={styles.accountTypeRow}>
                  {(["NEW", "EXISTING"] as StaffAccountType[]).map((type) => {
                    const selected = form.accountType === type;

                    return (
                      <Pressable
                        key={type}
                        style={[
                          styles.accountTypeButton,
                          selected && styles.accountTypeSelected,
                        ]}
                        onPress={() =>
                          setForm((current) => ({
                            ...current,
                            accountType: type,
                          }))
                        }
                      >
                        <Ionicons
                          name={
                            type === "NEW"
                              ? "person-add-outline"
                              : "person-outline"
                          }
                          size={19}
                          color={selected ? C.white : C.blue}
                        />

                        <Text
                          style={[
                            styles.accountTypeText,
                            selected && styles.accountTypeTextSelected,
                          ]}
                        >
                          {type === "NEW" ? "New Staff" : "Existing Customer"}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {form.accountType === "NEW" && (
                  <>
                    <Text style={styles.inputLabel}>First Name *</Text>

                    <TextInput
                      style={styles.input}
                      value={form.firstName}
                      onChangeText={(value) =>
                        setForm((current) => ({
                          ...current,
                          firstName: value,
                        }))
                      }
                      placeholder="Enter first name"
                      placeholderTextColor={C.muted}
                      maxLength={50}
                      autoCapitalize="words"
                    />

                    <Text style={styles.inputLabel}>Last Name *</Text>

                    <TextInput
                      style={styles.input}
                      value={form.lastName}
                      onChangeText={(value) =>
                        setForm((current) => ({
                          ...current,
                          lastName: value,
                        }))
                      }
                      placeholder="Enter last name"
                      placeholderTextColor={C.muted}
                      maxLength={50}
                      autoCapitalize="words"
                    />

                    <Text style={styles.inputLabel}>Email Address *</Text>

                    <TextInput
                      style={styles.input}
                      value={form.email}
                      onChangeText={(value) =>
                        setForm((current) => ({
                          ...current,
                          email: value,
                        }))
                      }
                      placeholder="staff@example.com"
                      placeholderTextColor={C.muted}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      maxLength={255}
                    />
                  </>
                )}

                <Text style={styles.inputLabel}>Phone Number *</Text>

                <TextInput
                  style={styles.input}
                  value={form.phone}
                  onChangeText={(value) =>
                    setForm((current) => ({
                      ...current,
                      phone: value,
                    }))
                  }
                  placeholder="Enter phone number"
                  placeholderTextColor={C.muted}
                  keyboardType="phone-pad"
                  maxLength={20}
                />

                {form.accountType === "EXISTING" && (
                  <Text style={styles.helperText}>
                    Enter the phone number registered to the existing MOVO
                    customer account.
                  </Text>
                )}
              </>
            )}

            <View style={styles.permissionHeader}>
              <View>
                <Text style={styles.permissionTitle}>Staff Permissions</Text>
                <Text style={styles.permissionSubtitle}>
                  Select the features this staff member can access.
                </Text>
              </View>

              <Pressable onPress={selectAllPermissions}>
                <Text style={styles.selectAllText}>
                  {form.permissions.length === STAFF_PERMISSIONS.length
                    ? "Clear All"
                    : "Select All"}
                </Text>
              </Pressable>
            </View>

            <View style={styles.permissionNotice}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color={C.blue}
              />
              <Text style={styles.permissionNoticeText}>
                You may leave all permissions unchecked. The staff member will
                have no access to restricted store features.
              </Text>
            </View>

            {PERMISSION_GROUPS.map((group) => (
              <View key={group.title} style={styles.permissionGroup}>
                <Text style={styles.permissionGroupTitle}>{group.title}</Text>

                {group.permissions.map((permission) => {
                  const checked = form.permissions.includes(permission);

                  return (
                    <Pressable
                      key={permission}
                      style={styles.permissionOption}
                      onPress={() => togglePermission(permission)}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          checked && styles.checkboxChecked,
                        ]}
                      >
                        {checked && (
                          <Ionicons
                            name="checkmark"
                            size={15}
                            color={C.white}
                          />
                        )}
                      </View>

                      <Text style={styles.permissionOptionText}>
                        {PERMISSION_LABELS[permission]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <Pressable
              style={[styles.saveButton, submitting && styles.disabledButton]}
              disabled={submitting}
              onPress={handleSave}
            >
              {submitting ? (
                <ActivityIndicator color={C.white} />
              ) : (
                <>
                  <Ionicons
                    name={editingMember ? "save-outline" : "person-add-outline"}
                    size={18}
                    color={C.white}
                  />

                  <Text style={styles.saveButtonText}>
                    {editingMember ? "Save Permissions" : "Add Staff Member"}
                  </Text>
                </>
              )}
            </Pressable>

            <Pressable
              style={styles.cancelButton}
              disabled={submitting}
              onPress={closeModal}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.bg,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
    backgroundColor: C.bg,
  },
  header: {
    backgroundColor: C.white,
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 25,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F0F4F9",
    justifyContent: "center",
    alignItems: "center",
  },
  headerCaption: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
  },
  heading: {
    color: C.navy,
    fontSize: 25,
    fontWeight: "900",
    marginTop: 24,
  },
  subheading: {
    color: C.muted,
    fontSize: 12,
    marginTop: 6,
  },
  listContent: {
    paddingHorizontal: 17,
    paddingBottom: 35,
    flexGrow: 1,
  },
  summary: {
    marginTop: 17,
    padding: 15,
    borderRadius: 16,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  summaryNumber: {
    color: C.navy,
    fontSize: 21,
    fontWeight: "900",
  },
  summaryLabel: {
    color: C.muted,
    fontSize: 11,
    marginTop: 2,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.blue,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 4,
  },
  addButtonText: {
    color: C.white,
    fontSize: 10,
    fontWeight: "800",
  },
  listHeader: {
    marginTop: 23,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  listTitle: {
    color: C.navy,
    fontSize: 16,
    fontWeight: "900",
  },
  listCount: {
    color: C.muted,
    fontSize: 11,
  },
  staffCard: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 14,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: C.border,
  },
  staffTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  avatar: {
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: C.blue,
    fontSize: 14,
    fontWeight: "900",
  },
  staffInfo: {
    flex: 1,
  },
  staffName: {
    color: C.navy,
    fontSize: 13,
    fontWeight: "900",
  },
  staffContact: {
    color: C.muted,
    fontSize: 10,
    marginTop: 4,
  },
  staffPhone: {
    color: C.muted,
    fontSize: 10,
    marginTop: 3,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 7,
  },
  activeBadge: {
    backgroundColor: "#E6F5EE",
  },
  inactiveBadge: {
    backgroundColor: "#FDECEC",
  },
  statusText: {
    fontSize: 8,
    fontWeight: "900",
  },
  activeText: {
    color: C.green,
  },
  inactiveText: {
    color: C.red,
  },
  invitationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 13,
  },
  invitationText: {
    color: C.navy,
    fontSize: 10,
    fontWeight: "700",
  },
  expiryText: {
    color: C.muted,
    fontSize: 9,
    marginTop: 5,
    marginLeft: 22,
  },
  permissionSummary: {
    backgroundColor: "#F5F8FC",
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
  },
  permissionHeading: {
    color: C.navy,
    fontSize: 10,
    fontWeight: "800",
  },
  permissionValue: {
    color: C.muted,
    fontSize: 10,
    marginTop: 4,
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginTop: 12,
  },
  secondaryAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: "#EAF2FF",
  },
  secondaryActionText: {
    color: C.blue,
    fontSize: 9,
    fontWeight: "800",
  },
  statusAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 9,
  },
  deactivateAction: {
    backgroundColor: "#FDECEC",
  },
  activateAction: {
    backgroundColor: "#E6F5EE",
  },
  statusActionText: {
    fontSize: 9,
    fontWeight: "800",
  },
  deactivateText: {
    color: C.red,
  },
  activateText: {
    color: C.green,
  },
  empty: {
    alignItems: "center",
    paddingTop: 55,
    paddingHorizontal: 25,
  },
  emptyTitle: {
    color: C.navy,
    fontSize: 15,
    fontWeight: "900",
    marginTop: 14,
  },
  emptyText: {
    color: C.muted,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 17,
    marginTop: 7,
  },
  emptyAddButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 18,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: "#EAF2FF",
  },
  emptyAddButtonText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "800",
  },
  modalScreen: {
    flex: 1,
    backgroundColor: C.bg,
  },
  modalHeader: {
    backgroundColor: C.white,
    paddingTop: Platform.OS === "ios" ? 20 : 18,
    paddingHorizontal: 20,
    paddingBottom: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  modalTitle: {
    color: C.navy,
    fontSize: 19,
    fontWeight: "900",
  },
  modalSubtitle: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5,
    maxWidth: 280,
  },
  closeButton: {
    width: 37,
    height: 37,
    borderRadius: 12,
    backgroundColor: C.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  modalContent: {
    padding: 18,
    paddingBottom: 40,
  },
  inputLabel: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 15,
    marginBottom: 7,
  },
  input: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 11,
    paddingHorizontal: 13,
    height: 47,
    color: C.navy,
    fontSize: 12,
  },
  accountTypeRow: {
    flexDirection: "row",
    gap: 9,
  },
  accountTypeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 13,
    borderRadius: 11,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
  },
  accountTypeSelected: {
    backgroundColor: C.blue,
    borderColor: C.blue,
  },
  accountTypeText: {
    color: C.blue,
    fontSize: 10,
    fontWeight: "800",
  },
  accountTypeTextSelected: {
    color: C.white,
  },
  helperText: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 7,
  },
  permissionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 25,
    marginBottom: 11,
  },
  permissionTitle: {
    color: C.navy,
    fontSize: 14,
    fontWeight: "900",
  },
  permissionSubtitle: {
    color: C.muted,
    fontSize: 10,
    marginTop: 4,
  },
  selectAllText: {
    color: C.blue,
    fontSize: 10,
    fontWeight: "900",
  },
  permissionNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 11,
    borderRadius: 10,
    backgroundColor: "#EAF2FF",
    marginBottom: 13,
  },
  permissionNoticeText: {
    flex: 1,
    color: C.navy,
    fontSize: 10,
    lineHeight: 15,
  },
  permissionGroup: {
    backgroundColor: C.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
    marginBottom: 10,
  },
  permissionGroupTitle: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 7,
  },
  permissionOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
    gap: 10,
  },
  checkbox: {
    width: 21,
    height: 21,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: C.blue,
    borderColor: C.blue,
  },
  permissionOptionText: {
    color: C.navy,
    fontSize: 11,
  },
  saveButton: {
    backgroundColor: C.blue,
    height: 49,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    marginTop: 20,
  },
  disabledButton: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "900",
  },
  cancelButton: {
    height: 43,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 7,
  },
  cancelButtonText: {
    color: C.muted,
    fontSize: 11,
    fontWeight: "800",
  },
  muted: {
    color: C.muted,
    fontSize: 12,
    marginTop: 12,
  },
  errorTitle: {
    color: C.navy,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 15,
    textAlign: "center",
  },
  errorText: {
    color: C.muted,
    fontSize: 12,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 18,
  },
  primaryButton: {
    backgroundColor: C.blue,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryButtonText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "800",
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 8,
  },
  retryButtonText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "800",
  },
});
