// Short messages that slide in at the top of the screen, where they are seen,
// and go away by themselves. Use these for anything that went wrong, and to
// confirm an action whose result is not otherwise obvious.
import { toast } from 'sonner-native';

/** Something went wrong, or what was entered needs fixing. */
export function showError(message: string) {
  toast.error(message);
}

/** An action worked. */
export function showSuccess(message: string) {
  toast.success(message);
}
