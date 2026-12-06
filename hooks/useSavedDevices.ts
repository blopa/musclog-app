import { useEffect, useState } from 'react';

import type BleDevice from '@/database/models/BleDevice';
import { BleDeviceService, SAVED_DEVICE_COLUMNS } from '@/database/services/BleDeviceService';
import { sortByLastUsed } from '@/utils/devices/savedDevices';
import { handleError } from '@/utils/handleError';

const NO_DEVICES: BleDevice[] = [];

export type SavedDevices = { devices: BleDevice[]; isLoading: boolean };

export function useSavedDevices(): SavedDevices {
  const [state, setState] = useState<SavedDevices>({ devices: NO_DEVICES, isLoading: true });

  useEffect(() => {
    const subscription = BleDeviceService.savedQuery()
      .observeWithColumns(SAVED_DEVICE_COLUMNS)
      .subscribe({
        next: (rows) => setState({ devices: sortByLastUsed(rows), isLoading: false }),
        error: (error: Error) => {
          setState({ devices: NO_DEVICES, isLoading: false });
          void handleError(error, 'devices.observeSaved', { showSnackbar: false });
        },
      });

    return () => subscription.unsubscribe();
  }, []);

  return state;
}
