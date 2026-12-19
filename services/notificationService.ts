import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { apiRequest } from "./api";

const PUSH_TOKEN_KEY = "movo_customer_expo_push_token";
const ANDROID_CHANNEL_ID = "movo-orders";

interface PushTokenResponse {
  success: boolean;
  message: string;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

async function configureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: "MOVO Orders",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#FF9F43",
    sound: "default",
  });
}

export async function registerDevicePushToken(): Promise<void> {
  try {
    if (!Device.isDevice) {
      console.log("Push notifications require a physical device.");
      return;
    }

    await configureAndroidChannel();

    let permission = await Notifications.getPermissionsAsync();

    if (!permission.granted) {
      permission = await Notifications.requestPermissionsAsync();
    }

    if (!permission.granted) {
      console.log("Push notification permission was not granted.");
      return;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    if (!projectId) {
      throw new Error("EAS project ID is missing.");
    }

    const tokenResult = await Notifications.getExpoPushTokenAsync({
      projectId,
    });

    const expoPushToken = tokenResult.data;

    const response = await apiRequest<PushTokenResponse>(
      "/notifications/push-token",
      {
        method: "POST",
        body: JSON.stringify({
          expoPushToken,
          platform: Platform.OS === "ios" ? "IOS" : "ANDROID",
          deviceName: Device.deviceName ?? null,
        }),
      },
    );

    if (response.success) {
      await SecureStore.setItemAsync(PUSH_TOKEN_KEY, expoPushToken);
      console.log("MOVO push token registered successfully.");
    }
  } catch (error) {
    // Push registration must never prevent normal login.
    console.warn("MOVO push token registration failed:", error);
  }
}

export async function unregisterDevicePushToken(): Promise<void> {
  try {
    const expoPushToken = await SecureStore.getItemAsync(PUSH_TOKEN_KEY);

    if (!expoPushToken) return;

    await apiRequest<PushTokenResponse>("/notifications/push-token", {
      method: "DELETE",
      body: JSON.stringify({ expoPushToken }),
    });

    await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);

    console.log("MOVO push token unregistered.");
  } catch (error) {
    // Preserve the token locally if the server request fails.
    console.warn("MOVO push token unregistration failed:", error);
  }
}
