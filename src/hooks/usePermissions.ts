import { useState, useEffect, useCallback } from 'react';
import {
  checkPermission,
  requestPermission,
  openPhotoSelection,
  PermissionStatus,
} from '../services/permissionsService';

export interface UsePermissionsResult {
  status: PermissionStatus;
  canManageSelection: boolean;
  loading: boolean;
  request: () => Promise<PermissionStatus>;
  manageSelection: () => Promise<void>;
  refresh: () => Promise<void>;
}

export function usePermissions(): UsePermissionsResult {
  const [status, setStatus] = useState<PermissionStatus>('undetermined');
  const [canManageSelection, setCanManageSelection] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const result = await checkPermission();
    setStatus(result.status);
    setCanManageSelection(result.canManageSelection);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const request = useCallback(async () => {
    setLoading(true);
    const result = await requestPermission();
    setStatus(result.status);
    setCanManageSelection(result.canManageSelection);
    setLoading(false);
    return result.status;
  }, []);

  const manageSelection = useCallback(async () => {
    await openPhotoSelection();
    // Refresh permission state after user returns from picker
    await refresh();
  }, [refresh]);

  return { status, canManageSelection, loading, request, manageSelection, refresh };
}