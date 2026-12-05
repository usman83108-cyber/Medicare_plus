export const MAX_PRESCRIPTION_BYTES = 5 * 1024 * 1024;

export const MEDICARE_PATHS = [
  "/dashboard",
  "/medicines",
  "/reminders",
  "/prescriptions",
  "/refill",
  "/family",
  "/reports",
  "/settings",
] as const;

export type MedicarePath = (typeof MEDICARE_PATHS)[number];
export type DoseStatus = "taken" | "skipped";
export type LanguageCode = "en" | "hi" | "ml";

const allowedDoseStatuses: readonly DoseStatus[] = ["taken", "skipped"];
const allowedLanguages: readonly LanguageCode[] = ["en", "hi", "ml"];
const allowedPrescriptionExtensions = ["png", "jpg", "jpeg", "pdf"] as const;

export function isDoseStatus(value: unknown): value is DoseStatus {
  return typeof value === "string" && allowedDoseStatuses.includes(value as DoseStatus);
}

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === "string" && allowedLanguages.includes(value as LanguageCode);
}

export function stockAfterDose(stock: number, status: DoseStatus): number {
  if (!Number.isInteger(stock) || stock < 0) return 0;
  return status === "taken" && stock > 0 ? stock - 1 : stock;
}

export function getLowStockMedicines<T extends { active: boolean; stock: number; refill_threshold: number }>(
  medicines: readonly T[],
): T[] {
  return medicines.filter((medicine) => medicine.active && medicine.stock <= medicine.refill_threshold);
}

export function normalizeReminderTimes(value: string): string | null {
  const times = value
    .split(",")
    .map((time) => time.trim())
    .filter(Boolean);
  const isValid = times.length > 0 && times.every((time) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time));

  return isValid ? [...new Set(times)].join(", ") : null;
}

export function isRegistrationPasswordValid(password: string): boolean {
  return password.length >= 8;
}

export function isPrescriptionFileAllowed(filename: string, size: number): boolean {
  const extension = filename.split(".").at(-1)?.toLowerCase();
  return (
    size > 0 &&
    size <= MAX_PRESCRIPTION_BYTES &&
    extension !== undefined &&
    allowedPrescriptionExtensions.includes(extension as (typeof allowedPrescriptionExtensions)[number])
  );
}

export function prescriptionContentType(filename: string): string {
  const extension = filename.split(".").at(-1)?.toLowerCase();
  if (extension === "png") return "image/png";
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (extension === "pdf") return "application/pdf";
  return "application/octet-stream";
}

export function safeMedicareRedirect(value: string | undefined): MedicarePath {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  const pathname = value.split(/[?#]/, 1)[0];
  return MEDICARE_PATHS.find((path) => path === pathname) ?? "/dashboard";
}

export function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function scheduledTimeForToday(date: Date, time: string): string {
  return `${localDateKey(date)} ${time}`;
}