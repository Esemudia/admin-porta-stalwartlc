export type CaseStatus = "active" | "pending" | "closed" | "on_hold" | "archived";
export type InvoiceStatus = "paid" | "pending" | "overdue";
export type StaffRole = "lawyer" | "front_desk" | "exec_secretary";
export const COURTS = [
  "State High Court",
  "Federal High Court",
  "Court of Appeal",
  "Supreme Court",
] as const;
export type CourtType = typeof COURTS[number];

export const NIGERIAN_STATES = [
  "Abia",
  "Adamawa",
  "Akwa Ibom",
  "Anambra",
  "Bauchi",
  "Bayelsa",
  "Benue",
  "Borno",
  "Cross River",
  "Delta",
  "Ebonyi",
  "Edo",
  "Ekiti",
  "Enugu",
  "FCT - Abuja",
  "Gombe",
  "Imo",
  "Jigawa",
  "Kaduna",
  "Kano",
  "Katsina",
  "Kebbi",
  "Kogi",
  "Kwara",
  "Lagos",
  "Nasarawa",
  "Niger",
  "Ogun",
  "Ondo",
  "Osun",
  "Oyo",
  "Plateau",
  "Rivers",
  "Sokoto",
  "Taraba",
  "Yobe",
  "Zamfara",
] as const;
export type NigerianState = typeof NIGERIAN_STATES[number];

export const DOCUMENT_CATEGORIES = [
  "Court Processes",
  "Exhibits",
  "Judgement",
  "Ruling",
  "Agreements",
  "Letter",
  "Petition",
  "Affidavit",
  "Court Pleadings",
  "Deed",
  "Will",
  "Trust",
  "Business Documents",
  "General Documents",
  "Others",
] as const;
export type DocumentCategory = typeof DOCUMENT_CATEGORIES[number];

export function normalizeDocumentCategory(category?: string): DocumentCategory {
  const raw = (category || "").trim();
  if (!raw) return "Court Processes";

  const exact = DOCUMENT_CATEGORIES.find(
    (c) => c.toLowerCase() === raw.toLowerCase(),
  );
  if (exact) return exact;

  const lower = raw.toLowerCase();
  if (lower.includes("exhibit") || lower.includes("evidence")) return "Exhibits";
  if (lower.includes("judgement") || lower.includes("judgment")) return "Judgement";
  if (lower.includes("ruling")) return "Ruling";
  if (lower.includes("agreement") || lower.includes("contract")) return "Agreements";
  if (lower.includes("letter") || lower.includes("correspondence")) return "Letter";
  if (lower.includes("petition")) return "Petition";
  if (lower.includes("affidavit")) return "Affidavit";
  if (lower.includes("pleading")) return "Court Pleadings";
  if (lower.includes("deed")) return "Deed";
  if (lower === "will" || lower.includes("testament")) return "Will";
  if (lower.includes("trust")) return "Trust";
  if (lower.includes("business")) return "Business Documents";
  if (lower.includes("general")) return "General Documents";
  if (lower.includes("other")) return "Others";
  return "Court Processes";
}

export function getDocumentCategoryMeta(category?: string): {
  label: DocumentCategory;
  icon: string;
  badgeClass: string;
  iconBoxClass: string;
} {
  const label = normalizeDocumentCategory(category);
  switch (label) {
    case "Exhibits":
      return {
        label,
        icon: "📎",
        badgeClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
        iconBoxClass: "bg-amber-500/10 border-amber-500/20",
      };
    case "Judgement":
      return {
        label,
        icon: "👨‍⚖️",
        badgeClass: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-500/35",
        iconBoxClass: "bg-yellow-500/15 border-yellow-500/25",
      };
    case "Ruling":
      return {
        label,
        icon: "🔨",
        badgeClass: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/30",
        iconBoxClass: "bg-orange-500/10 border-orange-500/20",
      };
    case "Agreements":
      return {
        label,
        icon: "🤝",
        badgeClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
        iconBoxClass: "bg-emerald-500/10 border-emerald-500/20",
      };
    case "Letter":
      return {
        label,
        icon: "✉️",
        badgeClass: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30",
        iconBoxClass: "bg-sky-500/10 border-sky-500/20",
      };
    case "Petition":
      return {
        label,
        icon: "📜",
        badgeClass: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/30",
        iconBoxClass: "bg-violet-500/10 border-violet-500/20",
      };
    case "Affidavit":
      return {
        label,
        icon: "🖋️",
        badgeClass: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/30",
        iconBoxClass: "bg-cyan-500/10 border-cyan-500/20",
      };
    case "Court Pleadings":
      return {
        label,
        icon: "🏛️",
        badgeClass: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30",
        iconBoxClass: "bg-indigo-500/10 border-indigo-500/20",
      };
    case "Deed":
      return {
        label,
        icon: "🏠",
        badgeClass: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/30",
        iconBoxClass: "bg-teal-500/10 border-teal-500/20",
      };
    case "Will":
      return {
        label,
        icon: "📋",
        badgeClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30",
        iconBoxClass: "bg-rose-500/10 border-rose-500/20",
      };
    case "Trust":
      return {
        label,
        icon: "🛡️",
        badgeClass: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30",
        iconBoxClass: "bg-purple-500/10 border-purple-500/20",
      };
    case "Business Documents":
      return {
        label,
        icon: "💼",
        badgeClass: "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/30",
        iconBoxClass: "bg-slate-500/10 border-slate-500/20",
      };
    case "General Documents":
      return {
        label,
        icon: "📄",
        badgeClass: "bg-zinc-500/10 text-zinc-600 dark:text-zinc-300 border-zinc-500/30",
        iconBoxClass: "bg-zinc-500/10 border-zinc-500/20",
      };
    case "Others":
      return {
        label,
        icon: "📁",
        badgeClass: "bg-stone-500/10 text-stone-600 dark:text-stone-300 border-stone-500/30",
        iconBoxClass: "bg-stone-500/10 border-stone-500/20",
      };
    case "Court Processes":
    default:
      return {
        label: "Court Processes",
        icon: "⚖️",
        badgeClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30",
        iconBoxClass: "bg-blue-500/10 border-blue-500/20",
      };
  }
}

export type DocType =
  | DocumentCategory
  | "court_processes"
  | "exhibits"
  | "pleading"
  | "court_order"
  | "brief"
  | "correspondence"
  | "evidence"
  | "contract";
export type MessageSender = "client" | "attorney";

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  specialisation?: string;
  phone: string;
  joinedDate: string;
  casesHandled: number;
  active: boolean;
}

export interface CaseUpdate {
  date: string;
  title: string;
  description: string;
  author: string;
}

export interface CaseDocument {
  id: string;
  caseId: string;
  name: string;
  type: DocType;
  uploadedBy: string;
  uploadedDate: string;
  sizeKb: number;
}

export interface Message {
  id: string;
  caseId: string;
  sender: MessageSender;
  senderName: string;
  timestamp: string;
  body: string;
}

export interface Appointment {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  attorney: string;
  caseId: string | null;
}

export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  company?: string;
  joinedDate: string;
  activeCases: number;
  totalBilled: number;
  outstanding: number;
}

export interface Case {
  id: string;
  caseNumber: string;
  suitNumber?: string;
  title: string;
  type: string;
  status: CaseStatus;
  attorney: string;
  uploadedBy: string;
  filedDate: string;
  nextHearing: string | null;
  description: string;
  clientName: string;
  clientId: string;
  court?: CourtType | string;
  state?: string;
  claimValue?: number;
  opposingParty?: string;
  updates: CaseUpdate[];
}

export interface Invoice {
  id: string;
  caseId: string;
  clientId: string;
  description: string;
  amount: number;
  status: InvoiceStatus;
  dueDate: string;
  issuedDate: string;
}

export const staffMembers: StaffMember[] = [];

export const clients: Client[] = [];

export const cases: Case[] = [];

export const caseDocuments: CaseDocument[] = [];

export const messages: Message[] = [];

export const appointments: Appointment[] = [];

export const invoices: Invoice[] = [];

