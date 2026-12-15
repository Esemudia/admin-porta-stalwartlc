import { useState, useEffect, useMemo } from "react";
import {
    sendClientUpdate,
    fetchEmailTransportStatus,
    fetchMatters,
    type ClientUpdateResponse,
} from "../api";

interface SendClientUpdateModalProps {
    clients: any[];
    initialClient?: any | null;
    initialMatters?: any[];
    initialMatterId?: string;
    onClose: () => void;
    onSent?: (res: ClientUpdateResponse) => void;
}

const UPDATE_TEMPLATES = [
    {
        label: "Case Progress Update",
        subject: "Case Progress & Status Update",
        body: "We are writing to provide you with an update on the current progress of your matter with Stalwart Law Consult.\n\nOur legal team has completed the recent procedural steps and will notify you promptly as soon as the next milestone or court date is confirmed.\n\nPlease feel free to reply to this email or contact chambers should you require any clarification.",
    },
    {
        label: "Upcoming Hearing Notice",
        subject: "Notice of Upcoming Court Hearing / Appearance",
        body: "Please be informed that your matter is scheduled for an upcoming court appearance.\n\nDate & Time: [Insert Date & Time]\nCourt / Venue: [Insert Court]\n\nOur counsel will be in attendance to represent your interests. Kindly reach out if you wish to schedule a briefing prior to the hearing.",
    },
    {
        label: "Document / Filing Update",
        subject: "Court Filing & Document Vault Update",
        body: "We wish to inform you that new legal processes / supporting documents relating to your matter have been filed and vaulted in our secure repository.\n\nYou may log in to your Client Portal at any time to review the updated records.",
    },
];

function getClientDisplayName(c: any): string {
    if (!c) return "Client";
    if ((c.type || "").toLowerCase() === "corporate") {
        return c.companyName || c.name || c.email || "Corporate Client";
    }
    return `${c.firstName || ""} ${c.lastName || ""}`.trim() || c.email || "Individual Client";
}

export default function SendClientUpdateModal({
    clients,
    initialClient = null,
    initialMatters,
    initialMatterId = "",
    onClose,
    onSent,
}: SendClientUpdateModalProps) {
    const activeClients = useMemo(
        () => (clients || []).filter(c => (c.status || "active").toLowerCase() !== "archived"),
        [clients],
    );

    const [recipientMode, setRecipientMode] = useState<"single" | "selected" | "all">(
        initialClient ? "single" : "selected",
    );
    const [selectedIds, setSelectedIds] = useState<string[]>(
        initialClient ? [initialClient._id || initialClient.id] : [],
    );
    const [matterId, setMatterId] = useState<string>(initialMatterId || "");
    const [matters, setMatters] = useState<any[]>(initialMatters || []);

    const [subject, setSubject] = useState("");
    const [body, setBody] = useState("");
    const [nextStep, setNextStep] = useState("");
    const [followUpDate, setFollowUpDate] = useState("");
    const [followUpTime, setFollowUpTime] = useState("10:00");
    const [followUpLocation, setFollowUpLocation] = useState("");
    const [scheduleCalendarFollowUp, setScheduleCalendarFollowUp] = useState(true);
    const [sendMessage, setSendMessage] = useState(true);
    const [sendEmail, setSendEmail] = useState(true);
    const [includeRepresentative, setIncludeRepresentative] = useState(true);
    const [ccInput, setCcInput] = useState("");

    const [emailStatus, setEmailStatus] = useState<{
        configured: boolean;
        provider: string;
        from?: string;
        hint?: string;
    } | null>(null);

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState<ClientUpdateResponse | null>(null);

    useEffect(() => {
        fetchEmailTransportStatus()
            .then(st => setEmailStatus(st))
            .catch(() => setEmailStatus({ configured: false, provider: "none" }));

        if (!initialMatters) {
            fetchMatters()
                .then(m => setMatters(Array.isArray(m) ? m : []))
                .catch(() => setMatters([]));
        }
    }, [initialMatters]);

    const selectedSingleClient = useMemo(() => {
        if (recipientMode === "single" && initialClient) return initialClient;
        if (selectedIds.length === 1) {
            return clients.find(c => (c._id || c.id) === selectedIds[0]) || null;
        }
        return null;
    }, [recipientMode, initialClient, selectedIds, clients]);

    const relevantMatters = useMemo(() => {
        if (!selectedSingleClient) return matters;
        const cid = selectedSingleClient._id || selectedSingleClient.id;
        const filtered = matters.filter(
            m => m.clientId === cid || m.client === cid || m.clientId?._id === cid,
        );
        return filtered.length > 0 ? filtered : matters;
    }, [matters, selectedSingleClient]);

    const toggleClientSelection = (id: string) => {
        setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
    };

    const handleApplyTemplate = (tpl: (typeof UPDATE_TEMPLATES)[number]) => {
        setSubject(tpl.subject);
        setBody(tpl.body);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        if (!sendMessage && !sendEmail) {
            setError("Select at least one delivery channel (In-App Message or Email).");
            return;
        }
        if (recipientMode !== "all" && selectedIds.length === 0) {
            setError("Please select at least one client recipient.");
            return;
        }
        if (!subject.trim()) {
            setError("Please enter a subject for this update.");
            return;
        }
        if (!body.trim()) {
            setError("Please write the update message.");
            return;
        }

        const ccList = ccInput
            .split(",")
            .map(s => s.trim())
            .filter(Boolean);

        setSubmitting(true);
        try {
            const response = await sendClientUpdate({
                ...(recipientMode === "all"
                    ? { sendToAll: true, clientIds: "all" }
                    : selectedIds.length === 1
                      ? { clientId: selectedIds[0] }
                      : { clientIds: selectedIds }),
                matterId: matterId || undefined,
                subject: subject.trim(),
                body: body.trim(),
                nextStep: nextStep.trim() || undefined,
                followUpDate: followUpDate || undefined,
                followUpTime: followUpDate ? followUpTime || "10:00" : undefined,
                followUpLocation: followUpLocation.trim() || undefined,
                scheduleCalendarFollowUp: Boolean(followUpDate && scheduleCalendarFollowUp),
                sendMessage,
                sendEmail,
                includeRepresentative,
                cc: ccList,
            });
            setResult(response);
            if (onSent) onSent(response);
        } catch (err: any) {
            setError(err.message || "Failed to send client update.");
        } finally {
            setSubmitting(false);
        }
    };

    const hasCorporateTarget =
        recipientMode === "all"
            ? activeClients.some(c => (c.type || "").toLowerCase() === "corporate" && c.representative?.email)
            : selectedIds.some(id => {
                  const c = clients.find(cl => (cl._id || cl.id) === id);
                  return (c?.type || "").toLowerCase() === "corporate" && c?.representative?.email;
              });

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-[var(--card)] w-full max-w-2xl rounded-xl shadow-2xl p-6 border border-[var(--border)] max-h-[92vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-start justify-between pb-4 border-b border-[var(--border)] mb-4">
                    <div>
                        <h2 className="text-xl font-serif font-semibold text-[var(--foreground)] flex items-center gap-2">
                            <span>📨</span> Send Client Update
                        </h2>
                        <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                            Deliver an official update directly to the client&apos;s portal messages and email inbox from Administration.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] text-2xl font-bold leading-none"
                    >
                        &times;
                    </button>
                </div>

                {/* Delivery Summary Result View */}
                {result ? (
                    <div className="space-y-4">
                        <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-sm font-medium flex items-start gap-3">
                            <span className="text-lg">✓</span>
                            <div>
                                <div>{result.message}</div>
                                {result.calendarEventsCreated && result.calendarEventsCreated > 0 && (
                                    <p className="text-xs text-blue-600 dark:text-blue-400 mt-1.5">
                                        📅 {result.calendarEventsCreated} follow-up calendar {result.calendarEventsCreated === 1 ? "event" : "events"} added to the Firm &amp; Client Calendar.
                                    </p>
                                )}
                                {result.emailConfigHint && (
                                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1.5">
                                        ℹ️ {result.emailConfigHint}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="rounded-lg border border-[var(--border)] overflow-hidden">
                            <div className="bg-[var(--muted)]/50 px-4 py-2 text-[11px] font-mono uppercase tracking-wider text-[var(--muted-foreground)]">
                                Delivery Breakdown ({result.results.length})
                            </div>
                            <div className="divide-y divide-[var(--border)] max-h-60 overflow-y-auto">
                                {result.results.map(item => (
                                    <div
                                        key={item.clientId}
                                        className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                    >
                                        <div>
                                            <div className="font-medium text-[var(--foreground)]">
                                                {item.clientName}
                                            </div>
                                            <div className="text-[var(--muted-foreground)] font-mono text-[11px]">
                                                {item.email}
                                                {item.cc.length > 0 ? ` (CC: ${item.cc.join(", ")})` : ""}
                                            </div>
                                            {item.emailError && item.emailStatus === "failed" && (
                                                <div className="text-red-500 text-[11px] mt-0.5">
                                                    Email error: {item.emailError}
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {item.messageSaved && (
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/15 text-blue-500 border border-blue-500/30">
                                                    💬 Message Saved
                                                </span>
                                            )}
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                                    item.emailStatus === "sent"
                                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                                        : item.emailStatus === "skipped"
                                                          ? "bg-slate-500/15 text-slate-400 border-slate-500/30"
                                                          : item.emailStatus === "not_configured"
                                                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                                                            : "bg-red-500/15 text-red-500 border-red-500/30"
                                                }`}
                                            >
                                                {item.emailStatus === "sent"
                                                    ? "📧 Email Sent"
                                                    : item.emailStatus === "skipped"
                                                      ? "Email Skipped"
                                                      : item.emailStatus === "not_configured"
                                                        ? "⚠️ SMTP Not Set"
                                                        : "✕ Email Failed"}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex justify-end pt-3 border-t border-[var(--border)]">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-5 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110"
                            >
                                Done
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500 text-xs flex items-center gap-2">
                                <span>⚠️</span>
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Recipient Selection */}
                        {initialClient ? (
                            <div className="p-3.5 rounded-lg bg-[var(--muted)]/40 border border-[var(--border)] flex items-center justify-between gap-3">
                                <div>
                                    <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--muted-foreground)]">
                                        Recipient Client
                                    </div>
                                    <div className="text-sm font-semibold text-[var(--foreground)] mt-0.5">
                                        {getClientDisplayName(initialClient)}
                                    </div>
                                    <div className="text-xs font-mono text-[var(--muted-foreground)]">
                                        {initialClient.email}
                                        {initialClient.clientNumber ? ` • ${initialClient.clientNumber}` : ""}
                                    </div>
                                </div>
                                <span className="text-xs px-2.5 py-1 rounded bg-[var(--secondary)] text-[var(--secondary-foreground)] font-mono capitalize">
                                    {initialClient.type || "client"}
                                </span>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)]">
                                    Recipients*
                                </label>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setRecipientMode("selected")}
                                        className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
                                            recipientMode === "selected"
                                                ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                                                : "bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)]"
                                        }`}
                                    >
                                        Select Clients ({selectedIds.length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setRecipientMode("all")}
                                        className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
                                            recipientMode === "all"
                                                ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                                                : "bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)]"
                                        }`}
                                    >
                                        All Active Clients ({activeClients.length})
                                    </button>
                                </div>

                                {recipientMode === "selected" && (
                                    <div className="max-h-36 overflow-y-auto border border-[var(--border)] rounded-lg bg-[var(--background)] divide-y divide-[var(--border)]">
                                        {activeClients.length === 0 ? (
                                            <div className="p-3 text-xs text-[var(--muted-foreground)]">
                                                No active clients available.
                                            </div>
                                        ) : (
                                            activeClients.map(c => {
                                                const cid = c._id || c.id;
                                                const checked = selectedIds.includes(cid);
                                                return (
                                                    <label
                                                        key={cid}
                                                        className="flex items-center justify-between px-3 py-2 text-xs hover:bg-[var(--muted)]/40 cursor-pointer"
                                                    >
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            <input
                                                                type="checkbox"
                                                                checked={checked}
                                                                onChange={() => toggleClientSelection(cid)}
                                                                className="rounded accent-[var(--primary)]"
                                                            />
                                                            <span className="font-medium text-[var(--foreground)] truncate">
                                                                {getClientDisplayName(c)}
                                                            </span>
                                                        </div>
                                                        <span className="font-mono text-[11px] text-[var(--muted-foreground)] truncate ml-2">
                                                            {c.email}
                                                        </span>
                                                    </label>
                                                );
                                            })
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Optional Linked Matter */}
                        <div>
                            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                Related Matter (Optional)
                            </label>
                            <select
                                value={matterId}
                                onChange={e => setMatterId(e.target.value)}
                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                            >
                                <option value="">General Client Update (No specific matter)</option>
                                {relevantMatters.map((m: any) => (
                                    <option key={m._id || m.id} value={m._id || m.id}>
                                        {m.matterNumber ? `[${m.matterNumber}] ` : ""}
                                        {m.title}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Quick Templates */}
                        <div>
                            <span className="block text-[10px] font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1.5">
                                Quick Update Templates
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                                {UPDATE_TEMPLATES.map(tpl => (
                                    <button
                                        key={tpl.label}
                                        type="button"
                                        onClick={() => handleApplyTemplate(tpl)}
                                        className="px-2.5 py-1 text-[11px] rounded border border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-colors"
                                    >
                                        + {tpl.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Subject */}
                        <div>
                            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                Update Subject*
                            </label>
                            <input
                                required
                                value={subject}
                                onChange={e => setSubject(e.target.value)}
                                placeholder="e.g. Case Status Update — Hearing Adjourned to Next Month"
                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                            />
                        </div>

                        {/* Message Body */}
                        <div>
                            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                Update Message*
                            </label>
                            <textarea
                                required
                                rows={5}
                                value={body}
                                onChange={e => setBody(e.target.value)}
                                placeholder="Write the update to send to the client via in-app message and email..."
                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] resize-y"
                            />
                        </div>

                        {/* Action / Next Step & Follow-Up Calendar */}
                        <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 space-y-3">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-xs font-mono uppercase tracking-wider font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                                    <span>🎯</span> Action / Next Step &amp; Follow-Up Calendar
                                </span>
                                <span className="text-[10px] font-mono text-[var(--muted-foreground)]">
                                    Displayed in Portal, Email &amp; Calendar
                                </span>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-[var(--foreground)] mb-1">
                                    Action / Next Step
                                </label>
                                <textarea
                                    rows={2}
                                    value={nextStep}
                                    onChange={e => setNextStep(e.target.value)}
                                    placeholder="e.g. Client to submit executed affidavit / Counsel to file reply & attend next hearing..."
                                    className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] resize-y"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div>
                                    <label className="block text-[11px] font-medium text-[var(--muted-foreground)] mb-1">
                                        📅 Follow-Up Date
                                    </label>
                                    <input
                                        type="date"
                                        value={followUpDate}
                                        onChange={e => setFollowUpDate(e.target.value)}
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-1.5 text-xs outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-[var(--muted-foreground)] mb-1">
                                        ⏰ Follow-Up Time
                                    </label>
                                    <input
                                        type="time"
                                        value={followUpTime}
                                        onChange={e => setFollowUpTime(e.target.value)}
                                        disabled={!followUpDate}
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-1.5 text-xs outline-none focus:border-[var(--primary)] text-[var(--foreground)] disabled:opacity-50"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-[var(--muted-foreground)] mb-1">
                                        📍 Venue / Location (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={followUpLocation}
                                        onChange={e => setFollowUpLocation(e.target.value)}
                                        placeholder="e.g. Courtroom 4 / Chambers"
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-1.5 text-xs outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>
                            </div>

                            {followUpDate && (
                                <label className="flex items-center gap-2 text-xs text-[var(--foreground)] cursor-pointer pt-0.5">
                                    <input
                                        type="checkbox"
                                        checked={scheduleCalendarFollowUp}
                                        onChange={e => setScheduleCalendarFollowUp(e.target.checked)}
                                        className="accent-[var(--primary)]"
                                    />
                                    <span>Automatically add this follow-up date to the Firm Calendar &amp; Client Portal Calendar</span>
                                </label>
                            )}
                        </div>

                        {/* Delivery Channels */}
                        <div className="p-3.5 rounded-lg bg-[var(--muted)]/30 border border-[var(--border)] space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)]">
                                    Delivery Channels
                                </span>
                                {emailStatus && (
                                    <span
                                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                                            emailStatus.configured
                                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                                : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                                        }`}
                                    >
                                        {emailStatus.configured
                                            ? `✓ Live Email Ready (${emailStatus.provider.toUpperCase()})`
                                            : "⚠️ SMTP Credentials Pending in .env"}
                                    </span>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                                <label className="flex items-center gap-2 p-2.5 rounded border border-[var(--border)] bg-[var(--background)] cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={sendMessage}
                                        onChange={e => setSendMessage(e.target.checked)}
                                        className="accent-[var(--primary)]"
                                    />
                                    <div>
                                        <div className="font-medium text-[var(--foreground)]">
                                            💬 In-App Message
                                        </div>
                                        <div className="text-[11px] text-[var(--muted-foreground)]">
                                            Posts to Client Portal & Communications log
                                        </div>
                                    </div>
                                </label>

                                <label className="flex items-center gap-2 p-2.5 rounded border border-[var(--border)] bg-[var(--background)] cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={sendEmail}
                                        onChange={e => setSendEmail(e.target.checked)}
                                        className="accent-[var(--primary)]"
                                    />
                                    <div>
                                        <div className="font-medium text-[var(--foreground)]">
                                            📧 Direct Email
                                        </div>
                                        <div className="text-[11px] text-[var(--muted-foreground)]">
                                            Dispatches branded email to client&apos;s inbox
                                        </div>
                                    </div>
                                </label>
                            </div>

                            {sendEmail && hasCorporateTarget && (
                                <label className="flex items-center gap-2 text-xs text-[var(--foreground)] pt-1 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={includeRepresentative}
                                        onChange={e => setIncludeRepresentative(e.target.checked)}
                                        className="accent-[var(--primary)]"
                                    />
                                    <span>Also CC Corporate Representative email (when available)</span>
                                </label>
                            )}

                            {sendEmail && (
                                <div className="pt-1">
                                    <label className="block text-[11px] text-[var(--muted-foreground)] mb-1">
                                        Additional CC Emails (comma-separated, optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={ccInput}
                                        onChange={e => setCcInput(e.target.value)}
                                        placeholder="e.g. partner@stalwartlc.com, secretary@client.com"
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-1.5 text-xs outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>
                            )}
                        </div>

                        {/* Actions */}
                        <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border)]">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 border border-[var(--border)] text-sm rounded hover:bg-[var(--muted)] text-[var(--foreground)]"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="px-5 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 disabled:opacity-50 transition-all"
                            >
                                {submitting
                                    ? "Sending Update..."
                                    : sendMessage && sendEmail
                                      ? "Send Message & Email"
                                      : sendEmail
                                        ? "Send Email Update"
                                        : "Send Message Update"}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
