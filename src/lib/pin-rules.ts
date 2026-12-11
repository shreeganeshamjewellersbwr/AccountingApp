/** Every PIN is exactly this many digits (shared by the login pad, Settings forms and the server). */
export const PIN_LENGTH = 4;

export function isValidPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);
}

/** keep only digits and cut extra ones typed by mistake */
export function cleanPin(text: string): string {
  return text.replace(/\D/g, "").slice(0, PIN_LENGTH);
}
