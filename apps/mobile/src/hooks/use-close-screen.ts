import { useRouter, type Href } from 'expo-router';

/**
 * Leaves the current screen: back to wherever the person came from, or to the
 * given screen when there is nowhere to go back to (the app was opened on a link).
 */
export function useCloseScreen(fallback: Href) {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) router.back();
    else router.replace(fallback);
  };
}
