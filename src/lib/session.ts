export function tapHaptic(): void {
  try {
    window.navigator.vibrate?.(12);
  } catch {
    // Vibration is optional on desktop browsers.
  }
}
