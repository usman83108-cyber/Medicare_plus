import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  isLanguageCode,
  localDateKey,
  prescriptionContentType,
  type DoseStatus,
  type LanguageCode,
} from "@/lib/medicare-domain";

export type MedicineRecord = Tables<"medicines">;
export type DoseRecord = Tables<"dose_logs">;
export type PrescriptionRecord = Tables<"prescriptions">;

export interface ProfileSummary {
  id: string;
  name: string;
  email: string;
  language: LanguageCode;
}

export interface ReportSummary {
  total: number;
  taken: number;
  skipped: number;
  recent: DoseRecord[];
}

// Create a private anonymous Supabase session automatically. Visitors do not
// need to enter an email, password, or use Google sign-in.
let guestSessionPromise: ReturnType<typeof supabase.auth.signInAnonymously> | null = null;

export async function ensureGuestSession() {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (sessionData.session?.user) return sessionData.session.user;

  // Reuse an in-flight request so concurrent route loaders do not create
  // multiple anonymous accounts for the same browser session.
  if (!guestSessionPromise) {
    guestSessionPromise = supabase.auth.signInAnonymously({
      options: { data: { name: "Guest", language: "en" } },
    });
  }

  try {
    const { data, error } = await guestSessionPromise;
    if (error || !data.user) throw error ?? new Error("Could not start a guest session.");
    return data.user;
  } finally {
    guestSessionPromise = null;
  }
}

async function requireSignedInUser() {
  return ensureGuestSession();
}

export const profileQueryOptions = () =>
  queryOptions({
    queryKey: ["medicare", "profile"],
    queryFn: async (): Promise<ProfileSummary> => {
      const user = await requireSignedInUser();
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (error) throw error;
      const metadataName = user.user_metadata["name"];
      const fallbackName = typeof metadataName === "string" ? metadataName : user.email?.split("@")[0] ?? "Member";
      const metadataLanguage = user.user_metadata["language"];
      const language = isLanguageCode(data?.language ?? metadataLanguage)
        ? (data?.language ?? metadataLanguage)
        : "en";

      return {
        id: user.id,
        name: data?.name ?? fallbackName,
        email: user.email ?? "",
        language,
      };
    },
  });

export const medicinesQueryOptions = () =>
  queryOptions({
    queryKey: ["medicare", "medicines"],
    queryFn: async (): Promise<MedicineRecord[]> => {
      const { data, error } = await supabase
        .from("medicines")
        .select("*")
        .order("active", { ascending: false })
        .order("name", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

export const recentDosesQueryOptions = (limit = 30) =>
  queryOptions({
    queryKey: ["medicare", "doses", limit],
    queryFn: async (): Promise<DoseRecord[]> => {
      const { data, error } = await supabase
        .from("dose_logs")
        .select("*")
        .order("logged_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data;
    },
  });

export const prescriptionsQueryOptions = () =>
  queryOptions({
    queryKey: ["medicare", "prescriptions"],
    queryFn: async (): Promise<PrescriptionRecord[]> => {
      const { data, error } = await supabase
        .from("prescriptions")
        .select("*")
        .order("uploaded_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

export const todayTakenCountQueryOptions = () =>
  queryOptions({
    queryKey: ["medicare", "today-taken"],
    queryFn: async (): Promise<number> => {
      const user = await requireSignedInUser();
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      const { count, error } = await supabase
        .from("dose_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("status", "taken")
        .gte("scheduled_time", `${localDateKey(start)} 00:00`)
        .lt("scheduled_time", `${localDateKey(end)} 00:00`);
      if (error) throw error;
      return count ?? 0;
    },
  });

export const reportSummaryQueryOptions = () =>
  queryOptions({
    queryKey: ["medicare", "report-summary"],
    queryFn: async (): Promise<ReportSummary> => {
      const user = await requireSignedInUser();
      const [totalResult, takenResult, skippedResult, recentResult] = await Promise.all([
        supabase.from("dose_logs").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase
          .from("dose_logs")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("status", "taken"),
        supabase
          .from("dose_logs")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("status", "skipped"),
        supabase
          .from("dose_logs")
          .select("*")
          .eq("user_id", user.id)
          .order("scheduled_time", { ascending: false })
          .limit(21),
      ]);

      if (totalResult.error) throw totalResult.error;
      if (takenResult.error) throw takenResult.error;
      if (skippedResult.error) throw skippedResult.error;
      if (recentResult.error) throw recentResult.error;

      return {
        total: totalResult.count ?? 0,
        taken: takenResult.count ?? 0,
        skipped: skippedResult.count ?? 0,
        recent: recentResult.data,
      };
    },
  });

export async function addMedicine(
  userId: string,
  input: {
    name: string;
    dosage: string;
    frequency: string;
    times: string;
    stock: number;
    refill_threshold: number;
    instructions: string;
  },
) {
  const { data, error } = await supabase
    .from("medicines")
    .insert({ ...input, user_id: userId })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateMedicineStock(id: string, stock: number) {
  const { error } = await supabase.from("medicines").update({ stock }).eq("id", id);
  if (error) throw error;
}

export async function removeMedicine(id: string) {
  const { error } = await supabase.from("medicines").delete().eq("id", id);
  if (error) throw error;
}

export async function logMedicineDose(medicineId: string, status: DoseStatus, scheduledTime: string) {
  const { error } = await supabase.rpc("log_medicine_dose", {
    p_medicine_id: medicineId,
    p_status: status,
    p_scheduled_time: scheduledTime,
  });
  if (error) throw error;
}

export async function updateProfileLanguage(userId: string, language: LanguageCode) {
  const { error } = await supabase.from("profiles").update({ language }).eq("id", userId);
  if (error) throw error;
}

export async function savePrescription(
  userId: string,
  file: File,
  extractedText: string,
  extractionStatus: "completed" | "unavailable",
) {
  const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "file";
  const storagePath = `${userId}/${crypto.randomUUID()}.${extension}`;
  const contentType = prescriptionContentType(file.name);
  const { error: uploadError } = await supabase.storage
    .from("prescriptions")
    .upload(storagePath, file, { contentType, upsert: false });
  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from("prescriptions")
    .insert({
      user_id: userId,
      storage_path: storagePath,
      original_name: file.name,
      extracted_text: extractedText,
      extraction_status: extractionStatus,
    })
    .select("*")
    .single();

  if (error) {
    await supabase.storage.from("prescriptions").remove([storagePath]);
    throw error;
  }
  return data;
}

export async function createPrescriptionLink(storagePath: string) {
  const { data, error } = await supabase.storage
    .from("prescriptions")
    .createSignedUrl(storagePath, 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function removePrescription(id: string, storagePath: string) {
  const { error: storageError } = await supabase.storage.from("prescriptions").remove([storagePath]);
  if (storageError) throw storageError;
  const { error } = await supabase.from("prescriptions").delete().eq("id", id);
  if (error) throw error;
}