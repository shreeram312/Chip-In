import { Alert } from 'react-native';

type Options = {
  title: string;
  message: string;
  /** The label of the button that goes ahead, such as "Delete". */
  confirmLabel: string;
  /** Shows the confirm button in red, for actions that cannot be undone. */
  destructive?: boolean;
};

/**
 * Asks the person to confirm something in the phone's own dialog.
 * Resolves true if they confirm, false if they cancel or dismiss it.
 */
export function confirmAction({ title, message, confirmLabel, destructive = false }: Options): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      // Tapping outside the dialog on Android counts as cancelling.
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
