import { describe, expect, it } from "vitest";

import {
  getLowStockMedicines,
  isDoseStatus,
  isPrescriptionFileAllowed,
  isRegistrationPasswordValid,
  normalizeReminderTimes,
  stockAfterDose,
} from "@/lib/medicare-domain";

describe("Medicare+ medication rules", () => {
  it("accepts only taken and skipped dose records", () => {
    expect(isDoseStatus("taken")).toBe(true);
    expect(isDoseStatus("skipped")).toBe(true);
    expect(isDoseStatus("missed")).toBe(false);
  });

  it("reduces stock for a taken dose but not a skipped dose or empty stock", () => {
    expect(stockAfterDose(2, "taken")).toBe(1);
    expect(stockAfterDose(2, "skipped")).toBe(2);
    expect(stockAfterDose(0, "taken")).toBe(0);
  });

  it("flags stock at or below the saved refill threshold", () => {
    const medicines = [
      { name: "At threshold", stock: 5, refill_threshold: 5, active: true },
      { name: "Above threshold", stock: 6, refill_threshold: 5, active: true },
      { name: "Inactive", stock: 0, refill_threshold: 5, active: false },
    ];
    expect(getLowStockMedicines(medicines).map((medicine) => medicine.name)).toEqual(["At threshold"]);
  });

  it("accepts a prescription up to and including the original 5 MB limit", () => {
    expect(isPrescriptionFileAllowed("scan.jpg", 5 * 1024 * 1024)).toBe(true);
    expect(isPrescriptionFileAllowed("scan.pdf", 5 * 1024 * 1024)).toBe(true);
  });

  it("rejects oversized or unsupported prescription files", () => {
    expect(isPrescriptionFileAllowed("scan.png", 5 * 1024 * 1024 + 1)).toBe(false);
    expect(isPrescriptionFileAllowed("scan.docx", 1000)).toBe(false);
  });

  it("requires reminder times in 24-hour HH:mm format", () => {
    expect(normalizeReminderTimes("08:00, 20:30")).toBe("08:00, 20:30");
    expect(normalizeReminderTimes("25:30")).toBeNull();
  });

  it("requires an eight-character minimum password when creating an account", () => {
    expect(isRegistrationPasswordValid("12345678")).toBe(true);
    expect(isRegistrationPasswordValid("1234567")).toBe(false);
  });
});