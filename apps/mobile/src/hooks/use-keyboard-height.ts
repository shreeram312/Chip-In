import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/**
 * How tall the on-screen keyboard is right now, or 0 when it is closed.
 *
 * Android draws apps edge to edge, so the keyboard slides over the screen
 * instead of shrinking it. Screens use this to lift their main button above the
 * keyboard, so it can be tapped without scrolling.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    // iOS announces the keyboard before it moves, Android only once it is there.
    const ios = process.env.EXPO_OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (event) =>
      setHeight(event.endCoordinates.height),
    );
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setHeight(0),
    );
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  return height;
}
