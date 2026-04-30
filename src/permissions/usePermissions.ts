import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import {
  checkPermission,
  requestPermission,
  openSettings,
} from './permissionsService';
import { PermissionState } from './permissionStates';

export function usePermissions() {
  const [permissionState, setPermissionState] =
    useState<PermissionState>('unknown');

  async function recheck() {
    const result = await checkPermission();
    setPermissionState(result);
  }

  useEffect(() => {
    recheck();

    const subscription = AppState.addEventListener('change', async (state) => {
      if (state === 'active') {
        await new Promise(r => setTimeout(r, 400));
        recheck();
      }
    });

    return () => subscription.remove();
  }, []);

  const request = useCallback(async () => {
    const result = await requestPermission();
    setPermissionState(result);
    await new Promise(r => setTimeout(r, 400));
    recheck();
  }, []);

  const openAppSettings = useCallback(() => {
    openSettings();
  }, []);

  return {
    permissionState,
    request,
    openAppSettings,
  };
}