import type { Dictionary } from "@/lib/i18n/translations";

/**
 * Checks a form the way the browser would (required, email, minimum
 * length), but answers in the app's own language and style instead of the
 * browser's native bubble, which shows in English and off-brand inside the
 * iOS app. Forms using it set `noValidate`.
 *
 * Returns the message for the first problem, after focusing that field,
 * or null when the form is fine.
 */
export function checkForm(form: HTMLFormElement, d: Dictionary): string | null {
  const v = d.auth.validation;
  for (const element of Array.from(form.elements)) {
    if (!(element instanceof HTMLInputElement) || element.disabled) continue;
    if (element.type === "checkbox" || element.type === "hidden") continue;
    const value = element.value.trim();
    let message: string | null = null;
    if (element.required && !value) {
      message = element.type === "email" ? v.emailRequired : element.type === "password" ? v.passwordRequired : v.required;
    } else if (value && element.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      message = v.emailInvalid;
    } else if (value && element.minLength > 0 && element.value.length < element.minLength) {
      message = v.tooShort.replace("{n}", String(element.minLength));
    }
    if (message) {
      element.focus();
      return message;
    }
  }
  return null;
}
