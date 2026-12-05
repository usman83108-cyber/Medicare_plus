import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BellRing,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  FileText,
  Pill,
  Plus,
  RefreshCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  addMedicine,
  createPrescriptionLink,
  logMedicineDose,
  medicinesQueryOptions,
  prescriptionsQueryOptions,
  profileQueryOptions,
  recentDosesQueryOptions,
  removeMedicine,
  removePrescription,
  reportSummaryQueryOptions,
  savePrescription,
  todayTakenCountQueryOptions,
  updateMedicineStock,
  updateProfileLanguage,
  type MedicineRecord,
} from "@/lib/medicare-data";
import {
  getLowStockMedicines,
  isPrescriptionFileAllowed,
  isLanguageCode,
  localDateKey,
  normalizeReminderTimes,
  scheduledTimeForToday,
  type DoseStatus,
  type LanguageCode,
} from "@/lib/medicare-domain";

function PageIntro({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children?: ReactNode }) {
  return (
    <div className="page-intro">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="page-description">{description}</p>
      </div>
      {children}
    </div>
  );
}

function SectionHeading({ eyebrow, title, trailing }: { eyebrow: string; title: string; trailing?: ReactNode }) {
  return (
    <div className="section-heading">
      <div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div>
      {trailing}
    </div>
  );
}

function EmptyState({ icon: Icon, title, detail }: { icon: typeof Pill; title: string; detail: string }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon aria-hidden="true" /></span>
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  );
}

function Stat({ label, value, note, tone }: { label: string; value: string | number; note: string; tone: "green" | "coral" | "blue" | "gold" }) {
  return (
    <article className="stat-tile">
      <span className={`stat-mark tone-${tone}`} aria-hidden="true" />
      <p className="stat-label">{label}</p>
      <strong>{value}</strong>
      <p className="stat-note">{note}</p>
    </article>
  );
}

export function DashboardPage() {
  const { data: profile } = useSuspenseQuery(profileQueryOptions());
  const { data: medicines } = useSuspenseQuery(medicinesQueryOptions());
  const { data: doses } = useSuspenseQuery(recentDosesQueryOptions(30));
  const { data: prescriptionRecords } = useSuspenseQuery(prescriptionsQueryOptions());
  const { data: takenToday } = useSuspenseQuery(todayTakenCountQueryOptions());
  const activeMedicines = useMemo(() => medicines.filter((medicine) => medicine.active), [medicines]);
  const lowStock = getLowStockMedicines(medicines);
  const medicineById = new Map(medicines.map((medicine) => [medicine.id, medicine]));
  const firstName = profile.name.trim().split(/\s+/)[0] ?? "there";

  return (
    <div className="page-stack">
      <section className="welcome-band">
        <div className="welcome-copy">
          <p className="eyebrow">YOUR PERSONAL MEDICINE COMPANION</p>
          <h1>Good to see you, {firstName}.</h1>
          <p>A calm place to keep your schedule and records together.</p>
        </div>
        <div className="welcome-symbol" aria-hidden="true"><Pill /></div>
      </section>

      <div className="stat-grid">
        <Stat label="ACTIVE MEDICINES" value={activeMedicines.length} note="In your current list" tone="green" />
        <Stat label="DOSES MARKED TODAY" value={takenToday} note="Recorded as taken" tone="blue" />
        <Stat label="LOW-STOCK ITEMS" value={lowStock.length} note="At or below your threshold" tone="gold" />
        <Stat label="PRESCRIPTION FILES" value={prescriptionRecords.length} note="Kept in your account" tone="coral" />
      </div>

      <div className="overview-grid">
        <section className="surface">
          <SectionHeading eyebrow="YOUR ROUTINE" title="Medicine list" trailing={<Button variant="link" asChild><Link to="/medicines">Manage list <ChevronRight aria-hidden="true" /></Link></Button>} />
          {activeMedicines.length ? (
            <div className="list-rows">
              {activeMedicines.slice(0, 5).map((medicine) => (
                <div className="medicine-row" key={medicine.id}>
                  <span className="medicine-symbol"><Pill aria-hidden="true" /></span>
                  <div className="row-main"><strong>{medicine.name}</strong><span>{medicine.dosage} · {medicine.frequency} · {medicine.times}</span></div>
                  <Badge variant={medicine.stock <= medicine.refill_threshold ? "destructive" : "secondary"}>{medicine.stock} left</Badge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={Pill} title="No medicines added yet" detail="Add the medicine names and schedule exactly as confirmed by your healthcare professional." />
          )}
          {!activeMedicines.length ? <Button asChild><Link to="/medicines"><Plus aria-hidden="true" /> Add a medicine</Link></Button> : null}
        </section>

        <section className="surface">
          <SectionHeading eyebrow="STOCK MONITOR" title="Refill attention" trailing={<Badge variant="outline">{lowStock.length} items</Badge>} />
          {lowStock.length ? (
            <div className="list-rows">
              {lowStock.slice(0, 4).map((medicine) => (
                <div className="alert-row" key={medicine.id}>
                  <span className="alert-symbol"><AlertTriangle aria-hidden="true" /></span>
                  <div className="row-main"><strong>{medicine.name}</strong><span>{medicine.stock} remaining · threshold {medicine.refill_threshold}</span></div>
                </div>
              ))}
            </div>
          ) : <p className="empty-copy">Your saved stock levels are above their refill thresholds.</p>}
          <p className="supporting-copy">Review refill needs with your usual pharmacy.</p>
          <Button variant="outline" asChild><Link to="/refill">Review refill watch <ArrowUpRight aria-hidden="true" /></Link></Button>
        </section>
      </div>

      <section className="surface">
        <SectionHeading eyebrow="RECENT ACTIVITY" title="Dose history" trailing={<Button variant="link" asChild><Link to="/reports">View reports <ChevronRight aria-hidden="true" /></Link></Button>} />
        {doses.length ? (
          <div className="list-rows">
            {doses.slice(0, 6).map((dose) => {
              const medicine = medicineById.get(dose.medicine_id);
              return (
                <div className="dose-row" key={dose.id}>
                  <span className={`dose-status-icon ${dose.status === "taken" ? "is-taken" : "is-skipped"}`}>
                    {dose.status === "taken" ? <Check aria-hidden="true" /> : <Clock3 aria-hidden="true" />}
                  </span>
                  <div className="row-main"><strong>{medicine?.name ?? "Medicine"}</strong><span>{dose.scheduled_time}</span></div>
                  <Badge variant={dose.status === "taken" ? "secondary" : "outline"}>{dose.status === "taken" ? "Taken" : "Skipped"}</Badge>
                </div>
              );
            })}
          </div>
        ) : <EmptyState icon={Clock3} title="No dose records yet" detail="When you mark a scheduled dose, it will appear here." />}
      </section>

      <p className="safety-note"><ShieldCheck aria-hidden="true" /> Medicare+ keeps records you enter; it does not prescribe or recommend doses.</p>
    </div>
  );
}

function MedicineRow({ medicine }: { medicine: MedicineRecord }) {
  const [stock, setStock] = useState(String(medicine.stock));
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();

  async function saveStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextStock = Number(stock);
    if (!Number.isInteger(nextStock) || nextStock < 0) {
      toast.error("Enter a whole number of zero or more.");
      return;
    }
    setBusy(true);
    try {
      await updateMedicineStock(medicine.id, nextStock);
      await queryClient.invalidateQueries({ queryKey: ["medicare"] });
      toast.success("Stock updated.");
    } catch {
      toast.error("Stock couldn’t be updated. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteThisMedicine() {
    if (!window.confirm(`Remove ${medicine.name} and its dose history?`)) return;
    setBusy(true);
    try {
      await removeMedicine(medicine.id);
      await queryClient.invalidateQueries({ queryKey: ["medicare"] });
      toast.success("Medicine removed.");
    } catch {
      toast.error("Medicine couldn’t be removed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="medicine-row medicine-row-editable">
      <span className="medicine-symbol"><Pill aria-hidden="true" /></span>
      <div className="row-main"><strong>{medicine.name}</strong><span>{medicine.dosage} · {medicine.frequency} · {medicine.times}</span>{medicine.instructions ? <small>{medicine.instructions}</small> : null}</div>
      <form className="stock-edit" onSubmit={saveStock}>
        <label className="stock-label" htmlFor={`stock-${medicine.id}`}>Stock</label>
        <Input id={`stock-${medicine.id}`} type="number" min="0" step="1" value={stock} onChange={(event) => setStock(event.target.value)} aria-label={`${medicine.name} stock count`} />
        <Button size="sm" variant="outline" type="submit" disabled={busy}>Save</Button>
      </form>
      <Button variant="ghost" size="icon" onClick={deleteThisMedicine} disabled={busy} aria-label={`Remove ${medicine.name}`} title="Remove medicine"><Trash2 aria-hidden="true" /></Button>
    </article>
  );
}

export function MedicinesPage() {
  const queryClient = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQueryOptions());
  const { data: medicines } = useSuspenseQuery(medicinesQueryOptions());
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [frequency, setFrequency] = useState("Daily");
  const [times, setTimes] = useState("08:00");
  const [stock, setStock] = useState("0");
  const [threshold, setThreshold] = useState("5");
  const [instructions, setInstructions] = useState("");
  const [saving, setSaving] = useState(false);
  const activeCount = medicines.filter((medicine) => medicine.active).length;

  async function handleAddMedicine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedTimes = normalizeReminderTimes(times);
    const numericStock = Number(stock);
    const numericThreshold = Number(threshold);
    if (!name.trim() || !dosage.trim() || !normalizedTimes) {
      toast.error("Add a medicine name, dosage, and valid 24-hour reminder times.");
      return;
    }
    if (!Number.isInteger(numericStock) || numericStock < 0 || !Number.isInteger(numericThreshold) || numericThreshold < 0) {
      toast.error("Stock and refill threshold must be whole numbers of zero or more.");
      return;
    }

    setSaving(true);
    try {
      await addMedicine(profile.id, {
        name: name.trim(),
        dosage: dosage.trim(),
        frequency,
        times: normalizedTimes,
        stock: numericStock,
        refill_threshold: numericThreshold,
        instructions: instructions.trim(),
      });
      await queryClient.invalidateQueries({ queryKey: ["medicare"] });
      setName("");
      setDosage("");
      setFrequency("Daily");
      setTimes("08:00");
      setStock("0");
      setThreshold("5");
      setInstructions("");
      toast.success("Medicine added.");
    } catch {
      toast.error("Medicine couldn’t be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-stack">
      <PageIntro eyebrow="MEDICINE LIBRARY" title="My medicines" description="Keep your medicine list and stock details up to date." />
      <div className="content-grid">
        <section className="surface">
          <SectionHeading eyebrow="YOUR LIST" title="Saved medicines" trailing={<Badge variant="secondary">{activeCount} active</Badge>} />
          {medicines.length ? (
            <div className="list-rows">
              {medicines.map((medicine) => <MedicineRow key={medicine.id} medicine={medicine} />)}
            </div>
          ) : <EmptyState icon={Pill} title="Your list is empty" detail="Add a medicine and its schedule to get started." />}
        </section>

        <section className="surface">
          <SectionHeading eyebrow="NEW ENTRY" title="Add a medicine" />
          <form className="form-stack" onSubmit={handleAddMedicine}>
            <label className="field-label">Medicine name<Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name on the package" required /></label>
            <label className="field-label">Dosage as prescribed<Input value={dosage} onChange={(event) => setDosage(event.target.value)} placeholder="For example, 1 tablet" required /></label>
            <label className="field-label">Frequency
              <Select value={frequency} onValueChange={setFrequency}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Daily">Daily</SelectItem>
                  <SelectItem value="Twice daily">Twice daily</SelectItem>
                  <SelectItem value="Three times daily">Three times daily</SelectItem>
                  <SelectItem value="As prescribed">As prescribed</SelectItem>
                  <SelectItem value="Weekly">Weekly</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="field-label">Reminder times<Input value={times} onChange={(event) => setTimes(event.target.value)} placeholder="08:00, 20:00" required /><small>Use 24-hour times, separated by commas.</small></label>
            <div className="two-fields">
              <label className="field-label">Current stock<Input type="number" min="0" step="1" value={stock} onChange={(event) => setStock(event.target.value)} /></label>
              <label className="field-label">Low-stock alert at<Input type="number" min="0" step="1" value={threshold} onChange={(event) => setThreshold(event.target.value)} /></label>
            </div>
            <label className="field-label">Notes from your prescription <Textarea rows={3} value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Optional notes" /></label>
            <Button type="submit" disabled={saving}><Plus aria-hidden="true" /> {saving ? "Saving…" : "Add medicine"}</Button>
          </form>
        </section>
      </div>
      <p className="safety-note"><CircleHelp aria-hidden="true" /> Enter medicine and dosage exactly as confirmed by your healthcare professional. Medicare+ does not recommend doses.</p>
    </div>
  );
}

export function RemindersPage() {
  const queryClient = useQueryClient();
  const { data: medicines } = useSuspenseQuery(medicinesQueryOptions());
  const { data: doses } = useSuspenseQuery(recentDosesQueryOptions(100));
  const activeMedicines = useMemo(() => medicines.filter((medicine) => medicine.active), [medicines]);
  const today = localDateKey(new Date());
  const loggedStatus = new Map(
    doses.filter((dose) => dose.scheduled_time.startsWith(today)).map((dose) => [`${dose.medicine_id}:${dose.scheduled_time.slice(11, 16)}`, dose.status]),
  );
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window) || Notification.permission !== "granted") return;
    const alreadySent = new Set<string>();
    const timer = window.setInterval(() => {
      const current = new Date();
      const time = current.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
      for (const medicine of activeMedicines) {
        const match = medicine.times.split(",").map((entry) => entry.trim()).includes(time);
        const key = `${localDateKey(current)}:${medicine.id}:${time}`;
        if (match && !alreadySent.has(key)) {
          alreadySent.add(key);
          new Notification(`Check your ${medicine.name} schedule`, { body: `Your saved reminder time is ${time}. Follow your healthcare professional’s instructions.` });
        }
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [activeMedicines]);

  async function enableNotifications() {
    if (!("Notification" in window)) {
      toast.error("This browser does not support notifications.");
      return;
    }
    const permission = await Notification.requestPermission();
    setNotificationsEnabled(permission === "granted");
    if (permission === "granted") toast.success("Reminders are enabled while this page stays open.");
    else toast.error("Notifications were not enabled.");
  }

  async function recordDose(medicine: MedicineRecord, time: string, status: DoseStatus) {
    try {
      await logMedicineDose(medicine.id, status, scheduledTimeForToday(new Date(), time));
      await queryClient.invalidateQueries({ queryKey: ["medicare"] });
      toast.success(status === "taken" ? "Dose marked as taken." : "Dose marked as skipped.");
    } catch {
      toast.error("That dose couldn’t be recorded. Please refresh and try again.");
    }
  }

  return (
    <div className="page-stack">
      <PageIntro eyebrow="DAILY PLAN" title="Reminders" description="See saved medicine times and record each dose." />
      <section className="surface">
        <SectionHeading eyebrow="TODAY’S SCHEDULE" title="Scheduled medicines" trailing={<Button variant="outline" onClick={enableNotifications} disabled={notificationsEnabled}><BellRing aria-hidden="true" /> {notificationsEnabled ? "Notifications on" : "Enable notifications"}</Button>} />
        {activeMedicines.length ? (
          <div className="list-rows">
            {activeMedicines.flatMap((medicine) => medicine.times.split(",").map((entry) => entry.trim()).filter(Boolean).map((time) => {
              const status = loggedStatus.get(`${medicine.id}:${time}`);
              return (
                <div className="reminder-row" key={`${medicine.id}:${time}`}>
                  <span className="time-chip">{time}</span>
                  <div className="row-main"><strong>{medicine.name}</strong><span>{medicine.dosage}{medicine.instructions ? ` · ${medicine.instructions}` : ""}</span></div>
                  {status ? <Badge variant={status === "taken" ? "secondary" : "outline"}>{status === "taken" ? "Taken" : "Skipped"}</Badge> : <div className="dose-actions"><Button size="sm" onClick={() => void recordDose(medicine, time, "taken")}><Check aria-hidden="true" /> Taken</Button><Button size="sm" variant="outline" onClick={() => void recordDose(medicine, time, "skipped")}>Skip</Button></div>}
                </div>
              );
            }))}
          </div>
        ) : <EmptyState icon={Clock3} title="No reminders yet" detail="Add medicine entries and reminder times first." />}
      </section>

      <section className="surface">
        <SectionHeading eyebrow="RECENT RECORDS" title="Dose history" />
        {doses.length ? (
          <div className="list-rows">
            {doses.slice(0, 12).map((dose) => {
              const medicine = medicines.find((item) => item.id === dose.medicine_id);
              return <div className="dose-row" key={dose.id}><span className={`dose-status-icon ${dose.status === "taken" ? "is-taken" : "is-skipped"}`}>{dose.status === "taken" ? <Check aria-hidden="true" /> : <Clock3 aria-hidden="true" />}</span><div className="row-main"><strong>{medicine?.name ?? "Medicine"}</strong><span>{dose.scheduled_time}</span></div><Badge variant={dose.status === "taken" ? "secondary" : "outline"}>{dose.status === "taken" ? "Taken" : "Skipped"}</Badge></div>;
            })}
          </div>
        ) : <p className="empty-copy">No doses have been recorded yet.</p>}
      </section>
      <p className="safety-note"><BellRing aria-hidden="true" /> Browser reminders only work while this page is open. Background alerts are not guaranteed.</p>
    </div>
  );
}

export function PrescriptionsPage() {
  const queryClient = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQueryOptions());
  const { data: prescriptions } = useSuspenseQuery(prescriptionsQueryOptions());
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [links, setLinks] = useState<Record<string, string>>({});

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      toast.error("Choose an image or PDF first.");
      return;
    }
    if (!isPrescriptionFileAllowed(file.name, file.size)) {
      toast.error("Choose a PNG, JPG, JPEG, or PDF file up to 5 MB.");
      return;
    }
    setBusy(true);
    let extractedText = "";
    let extractionStatus: "completed" | "unavailable" = "completed";
    const isPdf = file.name.toLowerCase().endsWith(".pdf");
    if (isPdf) {
      extractionStatus = "unavailable";
    } else {
      try {
        const { createWorker } = await import("tesseract.js");
        const worker = await createWorker("eng");
        try {
          const result = await worker.recognize(file);
          extractedText = result.data.text.slice(0, 12_000);
        } finally {
          await worker.terminate();
        }
      } catch {
        extractionStatus = "unavailable";
      }
    }

    try {
      await savePrescription(profile.id, file, extractedText, extractionStatus);
      await queryClient.invalidateQueries({ queryKey: ["medicare"] });
      setFile(null);
      toast.success("Prescription file saved privately to your account.");
    } catch {
      toast.error("The prescription file couldn’t be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function openOriginal(id: string, storagePath: string) {
    try {
      const signedUrl = await createPrescriptionLink(storagePath);
      setLinks((current) => ({ ...current, [id]: signedUrl }));
    } catch {
      toast.error("The original file couldn’t be opened.");
    }
  }

  async function deleteFile(id: string, storagePath: string) {
    if (!window.confirm("Delete this prescription file and its extracted text?")) return;
    try {
      await removePrescription(id, storagePath);
      await queryClient.invalidateQueries({ queryKey: ["medicare"] });
      toast.success("Prescription removed.");
    } catch {
      toast.error("The prescription couldn’t be removed. Please try again.");
    }
  }

  return (
    <div className="page-stack">
      <PageIntro eyebrow="DOCUMENT INTAKE" title="Prescriptions" description="Keep a private copy and review any text recognition against the original." />
      <div className="content-grid">
        <section className="surface">
          <SectionHeading eyebrow="PRIVATE UPLOAD" title="Add a prescription" trailing={<Badge variant="outline">Max 5 MB</Badge>} />
          <form className="form-stack" onSubmit={handleUpload}>
            <label className="upload-zone">
              <Upload aria-hidden="true" />
              <strong>{file ? file.name : "Choose a prescription file"}</strong>
              <span>PNG, JPG, JPEG, or PDF</span>
              <Input type="file" accept=".png,.jpg,.jpeg,.pdf" onChange={(event) => setFile(event.target.files?.[0] ?? null)} aria-label="Choose a prescription file" />
            </label>
            <p className="supporting-copy">Image text recognition runs in your browser when available. PDF text recognition is not enabled. Always compare recognized text with the original.</p>
            <Button type="submit" disabled={busy || !file}><Upload aria-hidden="true" /> {busy ? "Reading and saving…" : "Save private copy"}</Button>
          </form>
        </section>

        <section className="surface">
          <SectionHeading eyebrow="YOUR RECORDS" title="Saved files" trailing={<Badge variant="secondary">{prescriptions.length}</Badge>} />
          {prescriptions.length ? (
            <div className="list-rows">
              {prescriptions.map((item) => (
                <article className="prescription-row" key={item.id}>
                  <span className="file-symbol"><FileText aria-hidden="true" /></span>
                  <div className="row-main"><strong>{item.original_name}</strong><span>{new Date(item.uploaded_at).toLocaleDateString()}</span>
                    {item.extraction_status === "completed" && item.extracted_text ? <details className="ocr-details"><summary>Review recognized text</summary><pre>{item.extracted_text}</pre></details> : <small>{item.extraction_status === "unavailable" ? "Text recognition unavailable; review the original." : "No text recognition recorded."}</small>}
                    {links[item.id] ? <a className="inline-link" href={links[item.id]} target="_blank" rel="noreferrer">Open original file</a> : <Button className="file-action" variant="link" onClick={() => void openOriginal(item.id, item.storage_path)}>Open original file</Button>}
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => void deleteFile(item.id, item.storage_path)} aria-label={`Delete ${item.original_name}`} title="Delete file"><Trash2 aria-hidden="true" /></Button>
                </article>
              ))}
            </div>
          ) : <EmptyState icon={FileText} title="No files uploaded" detail="Prescription files you save will appear here." />}
        </section>
      </div>
      <div className="notice-band"><ShieldCheck aria-hidden="true" /><div><strong>Review every detail</strong><p>Text recognition can misread medicine names, strengths, and instructions. Medicare+ does not create treatment schedules from uploaded files.</p></div></div>
    </div>
  );
}

export function RefillPage() {
  const { data: medicines } = useSuspenseQuery(medicinesQueryOptions());
  const lowStock = getLowStockMedicines(medicines);
  return (
    <div className="page-stack">
      <PageIntro eyebrow="STOCK MONITOR" title="Refill watch" description="Review medicines at or below your own saved stock threshold." />
      <section className="surface">
        <SectionHeading eyebrow="REFILL ATTENTION" title="Stock needing review" trailing={<Badge variant={lowStock.length ? "destructive" : "secondary"}>{lowStock.length} items</Badge>} />
        {lowStock.length ? <div className="list-rows">{lowStock.map((medicine) => <div className="alert-row" key={medicine.id}><span className="alert-symbol"><AlertTriangle aria-hidden="true" /></span><div className="row-main"><strong>{medicine.name}</strong><span>{medicine.stock} remaining · alert at {medicine.refill_threshold}</span></div><Button variant="outline" asChild><Link to="/medicines">Update stock</Link></Button></div>)}</div> : <EmptyState icon={RefreshCcw} title="No low-stock items" detail="Saved medicine stock is above its refill threshold." />}
      </section>
      <div className="notice-band"><CircleHelp aria-hidden="true" /><div><strong>Ordering is not connected</strong><p>This page tracks stock only. It does not place pharmacy orders, compare prices, or process payments. Confirm refills with your pharmacist.</p></div></div>
    </div>
  );
}

export function FamilyPage() {
  const { data: medicines } = useSuspenseQuery(medicinesQueryOptions());
  const { data: doses } = useSuspenseQuery(recentDosesQueryOptions(20));
  const activeMedicines = medicines.filter((medicine) => medicine.active);
  const medicineById = new Map(medicines.map((medicine) => [medicine.id, medicine]));
  return (
    <div className="page-stack">
      <PageIntro eyebrow="PERSONAL OVERVIEW" title="Family view" description="A concise view of the medicines and dose records in your account." />
      <div className="notice-band"><ShieldCheck aria-hidden="true" /><div><strong>Your account only</strong><p>This page does not share records with family members or caregivers. Sharing and invitations are not part of this version.</p></div></div>
      <section className="surface"><SectionHeading eyebrow="CURRENT ROUTINE" title="Active medicines" />{activeMedicines.length ? <div className="list-rows">{activeMedicines.map((medicine) => <div className="medicine-row" key={medicine.id}><span className="medicine-symbol"><Pill aria-hidden="true" /></span><div className="row-main"><strong>{medicine.name}</strong><span>{medicine.dosage} · {medicine.frequency} · {medicine.times}</span></div><Badge variant="secondary">{medicine.stock} left</Badge></div>)}</div> : <EmptyState icon={Pill} title="No active medicines" detail="Add medicines to see them here." />}</section>
      <section className="surface"><SectionHeading eyebrow="RECENT RECORDS" title="Dose activity" />{doses.length ? <div className="list-rows">{doses.map((dose) => <div className="dose-row" key={dose.id}><span className={`dose-status-icon ${dose.status === "taken" ? "is-taken" : "is-skipped"}`}>{dose.status === "taken" ? <Check aria-hidden="true" /> : <Clock3 aria-hidden="true" />}</span><div className="row-main"><strong>{medicineById.get(dose.medicine_id)?.name ?? "Medicine"}</strong><span>{dose.scheduled_time}</span></div><Badge variant={dose.status === "taken" ? "secondary" : "outline"}>{dose.status === "taken" ? "Taken" : "Skipped"}</Badge></div>)}</div> : <p className="empty-copy">No dose activity yet.</p>}</section>
    </div>
  );
}

export function ReportsPage() {
  const { data: summary } = useSuspenseQuery(reportSummaryQueryOptions());
  const percentage = summary.total ? Math.round((summary.taken / summary.total) * 100) : 0;
  const medicineQuery = useSuspenseQuery(medicinesQueryOptions());
  const medicineById = new Map(medicineQuery.data.map((medicine) => [medicine.id, medicine]));
  const grouped = new Map<string, { taken: number; skipped: number }>();
  for (const dose of summary.recent) {
    const day = dose.scheduled_time.slice(0, 10);
    const existing = grouped.get(day);
    if (existing) existing[dose.status === "taken" ? "taken" : "skipped"] += 1;
    else grouped.set(day, { taken: dose.status === "taken" ? 1 : 0, skipped: dose.status === "skipped" ? 1 : 0 });
  }

  return (
    <div className="page-stack">
      <PageIntro eyebrow="PERSONAL RECORDS" title="Reports" description="A summary of dose records you entered in Medicare+." />
      <div className="stat-grid">
        <Stat label="RECORDED DOSES" value={summary.total} note="All saved entries" tone="green" />
        <Stat label="MARKED TAKEN" value={summary.taken} note="Recorded as taken" tone="blue" />
        <Stat label="MARKED SKIPPED" value={summary.skipped} note="Recorded as skipped" tone="coral" />
        <Stat label="TAKEN SHARE" value={`${percentage}%`} note="Of saved entries" tone="gold" />
      </div>
      <section className="surface">
        <SectionHeading eyebrow="RECENT ACTIVITY" title="Dose records by day" />
        {grouped.size ? <div className="list-rows">{Array.from(grouped.entries()).map(([day, counts]) => <div className="report-row" key={day}><div className="row-main"><strong>{new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</strong><span>{counts.taken} taken · {counts.skipped} skipped</span></div><progress className="report-progress" max={counts.taken + counts.skipped || 1} value={counts.taken} aria-label={`${counts.taken} of ${counts.taken + counts.skipped} doses marked taken`} /></div>)}</div> : <EmptyState icon={Activity} title="No dose records yet" detail="Log a dose to begin building your personal report." />}
      </section>
      <p className="safety-note"><CircleHelp aria-hidden="true" /> These are manually recorded entries, not a medical assessment or clinically validated adherence measure.</p>
    </div>
  );
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQueryOptions());
  const [language, setLanguage] = useState<LanguageCode>(profile.language);
  const [saving, setSaving] = useState(false);

  useEffect(() => setLanguage(profile.language), [profile.language]);

  async function saveLanguage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await updateProfileLanguage(profile.id, language);
      await queryClient.invalidateQueries({ queryKey: ["medicare", "profile"] });
      toast.success("Language preference saved.");
    } catch {
      toast.error("Your preference couldn’t be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function chooseLanguage(value: string) {
    if (isLanguageCode(value)) setLanguage(value);
  }

  return (
    <div className="page-stack">
      <PageIntro eyebrow="ACCOUNT PREFERENCES" title="Settings" description="Manage your saved profile preference and account details." />
      <div className="content-grid">
        <section className="surface">
          <SectionHeading eyebrow="PREFERENCES" title="Language" />
          <form className="form-stack" onSubmit={saveLanguage}>
            <label className="field-label">Preferred language
              <Select value={language} onValueChange={chooseLanguage}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="en">English</SelectItem><SelectItem value="hi">Hindi</SelectItem><SelectItem value="ml">Malayalam</SelectItem></SelectContent>
              </Select>
            </label>
            <p className="supporting-copy">Your preference is saved to your account. The interface is currently in English.</p>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save preference"}</Button>
          </form>
        </section>
        <section className="surface">
          <SectionHeading eyebrow="ACCOUNT" title="Your profile" />
          <div className="profile-summary"><span className="account-avatar" aria-hidden="true">{profile.name.charAt(0).toUpperCase()}</span><div><strong>{profile.name}</strong><span>{profile.email}</span></div></div>
          <p className="supporting-copy">Your account is protected by email verification and password sign-in.</p>
        </section>
      </div>
      <div className="notice-band"><ShieldCheck aria-hidden="true" /><div><strong>Personal organizer, not a medical service</strong><p>Medicare+ does not diagnose, prescribe, or recommend dosage. Before storing real medical documents, review the privacy and legal requirements that apply to you.</p></div></div>
    </div>
  );
}