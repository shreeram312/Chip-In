import { useState } from 'react';

/**
 * Pull-to-refresh state. The spinner shows only for a pull the person made,
 * not for the quiet background re-checks.
 */
export function useManualRefresh(reload: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);

  function onRefresh() {
    setRefreshing(true);
    reload().finally(() => setRefreshing(false));
  }

  return { refreshing, onRefresh };
}
