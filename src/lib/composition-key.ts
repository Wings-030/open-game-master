// Enter confirms the candidate in a Chinese input method. Some browsers
// clear isComposing just before that last keydown but still report 229.
export function isCompositionKey(event: Pick<KeyboardEvent, "isComposing" | "keyCode">): boolean {
  return event.isComposing || event.keyCode === 229;
}
