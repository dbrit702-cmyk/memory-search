import * as MediaLibrary from 'expo-media-library';

export type PermissionStatus =
  | 'undetermined'
  | 'granted_full'
  | 'granted_partial'
  | 'denied'
  | 'permanently_denied';

export interface PermissionResult {
  status: PermissionStatus;
  canManageSelection: boolean;
}

export async function checkPermission(): Promise<PermissionResult> {
  const { status, accessPrivileges, canAskAgain } =
    await MediaLibrary.getPermissionsAsync();

  if (status === 'granted') {
    return {
      status: accessPrivileges === 'limited' ? 'granted_partial' : 'granted_full',
      canManageSelection: accessPrivileges === 'limited',
    };
  }
  if (status === 'undetermined') {
    return { status: 'undetermined', canManageSelection: false };
  }
  if (status === 'denied' && canAskAgain) {
    return { status: 'denied', canManageSelection: false };
  }
  return { status: 'permanently_denied', canManageSelection: false };
}

export async function requestPermission(): Promise<PermissionResult> {
  const { status, accessPrivileges, canAskAgain } =
    await MediaLibrary.requestPermissionsAsync(false);

  if (status === 'granted') {
    return {
      status: accessPrivileges === 'limited' ? 'granted_partial' : 'granted_full',
      canManageSelection: accessPrivileges === 'limited',
    };
  }
  if (status === 'undetermined') {
    return { status: 'undetermined', canManageSelection: false };
  }
  if (status === 'denied' && canAskAgain) {
    return { status: 'denied', canManageSelection: false };
  }
  return { status: 'permanently_denied', canManageSelection: false };
}

export async function openPhotoSelection(): Promise<void> {
  try {
    await MediaLibrary.presentPermissionsPickerAsync();
  } catch (e) {
    console.warn('[permissionsService] presentPermissionsPickerAsync failed', e);
  }
}