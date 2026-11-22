/**
 * Input sanitization utility to prevent XSS and control character injection
 */

export function sanitizeText(input = "", maxLength = 1000) {
  if (typeof input !== "string") return "";

  return input
    .slice(0, maxLength)
    .replace(/[<>]/g, "") // strip raw HTML tags
    .replace(/[\u0000-\u0008\u000B-\u000C\u000E-\u001F\u007F]/g, "") // strip non-printable control chars
    .trim();
}

export function sanitizeEmail(email = "") {
  if (typeof email !== "string") return "";
  return email.toLowerCase().trim().slice(0, 150);
}

export function sanitizePhone(phone = "") {
  if (typeof phone !== "string") return "";
  return phone.replace(/[^\d+]/g, "").trim().slice(0, 20);
}
