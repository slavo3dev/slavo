/** Contact-form input, strictly validated (Phase 02B.1, report 17 F7). Lengths match the database policy. */
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

function field(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length > 0 && text.length <= max ? text : null;
}

export interface ContactMessage {
  email: string;
  name: string;
  subject: string;
  department: string;
  message: string;
}

export function parseContact(body: unknown): ContactMessage | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const input = body as Record<string, unknown>;
  const email = field(input.email, 320);
  const name = field(input.name, 200);
  const subject = field(input.subject, 200);
  const department = field(input.department, 100);
  const message = field(input.message, 5000);
  if (!email || !EMAIL.test(email) || !name || !subject || !department || !message) return null;
  return { email, name, subject, department, message };
}
