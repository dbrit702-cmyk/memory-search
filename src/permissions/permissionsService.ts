import * as MediaLibrary from 'expo-media-library';
import { Linking } from 'react-native';
import { PermissionState } from './permissionStates';

export async function checkPermission(): Promise<PermissionState> {
  const { status, accessPrivileges } = await MediaLibrary.getPermissionsAsync();

  if (status === 'granted') {
    if (accessPrivileges === 'limited') {
      return 'granted-partial';
    }
    return 'granted-full';
  }

  if (status === 'denied') {
    const { canAskAgain } = await MediaLibrary.getPermissionsAsync();
    return canAskAgain ? 'denied' : 'blocked';
  }

  return 'unknown';
}

export async function requestPermission(): Promise<PermissionState> {
  const { status, accessPrivileges, canAskAgain } =
    await MediaLibrary.requestPermissionsAsync();

  if (status === 'granted') {
    if (accessPrivileges === 'limited') {
      return 'granted-partial';
    }
    return 'granted-full';
  }

  if (!canAskAgain) {
    return 'blocked';
  }

  return 'denied';
}

export function openSettings(): void {
  Linking.openSettings();
}