import { useCallback, useEffect, useState } from 'react';
import {
  checkPermission,
  requestPermission,
  openSettings,
} from './permissionsService';
import { PermissionState } from './permissionStates';

export function usePermissions() {
  const [permissionState, setPermissionState] =
    useState<PermissionState>('unknown');

  useEffect(() => {
    checkPermission().then(setPermissionState);
  }, []);

  const request = useCallback(async () => {
    const result = await requestPermission();
    setPermissionState(result);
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