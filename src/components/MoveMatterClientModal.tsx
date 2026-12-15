import { useState, useMemo } from "react";
import { reassignMatterClient } from "../api";

interface MoveMatterClientModalProps {
    matter: {
        id: string;
        title: string;
        matterNumber?: string;
        clientId?: string;
        clientName?: string;
    };
    clients: any[];
    onClose: () => void;
    onMoved: (result: {
        message: string;
        newClientId: string;
        newClientName: string;
        matter?: any;
    }) => void;
}

function formatClientLabel(c: any): string {
    if (!c) return "Unknown Client";
    if ((c.type || "").toLowerCase() === "corporate") {
        return c.companyName || c.name || c.email || "Corporate Client";
    }
    return `${c.firstName || ""} ${c.lastName || ""}`.trim() || c.companyName || c.email || "Client";
}

export default function MoveMatterClientModal({
    matter,
    clients,
    onClose,
    onMoved,
}: MoveMatterClientModalProps) {
    const currentClientId = (matter.clientId || "").toString();

    const currentClientObj = useMemo(
        () => clients.find((c: any) => (c._id || c.id)?.toString() === currentClientId) || null,
        [clients, currentClientId],
    );
    const currentClientDisplay = matter.clientName || (currentClientObj ? formatClientLabel(currentClientObj) : "Unassigned / Unknown Client");

    const [search, setSearch] = useState("");
    const [targetClientId, setTargetClientId] = useState("");
    const [transferLinkedRecords, setTransferLinkedRecords] = useState(true);
    const [reason, setReason] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    const candidateClients = useMemo(() => {
        const q = search.trim().toLowerCase();
        return (clients || [])
            .filter((c: any) => {
                const cid = (c._id || c.id)?.toString();
                if (!cid || cid === currentClientId) return false;
                if ((c.status || "active").toLowerCase() === "archived") return false;
                if (!q) return true;
                const label = formatClientLabel(c).toLowerCase();
                const email = (c.email || "").toLowerCase();
                const num = (c.clientNumber || "").toLowerCase();
                return label.includes(q) || email.includes(q) || num.includes(q);
            })
            .sort((a: any, b: any) => formatClientLabel(a).localeCompare(formatClientLabel(b)));
    }, [clients, currentClientId, search]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        if (!targetClientId) {
            setError("Please select the destination client.");
            return;
        }
        if (targetClientId === currentClientId) {
            setError("The matter is already assigned to this client.");
            return;
        }

        setSubmitting(true);
        try {
            const res = await reassignMatterClient(matter.id, {
                clientId: targetClientId,
                transferLinkedRecords,
                reason: reason.trim() || undefined,
            });
            onMoved({
                message: res?.message || "Matter moved to the selected client.",
                newClientId: res?.newClientId || targetClientId,
                newClientName:
                    res?.newClientName ||
                    formatClientLabel(clients.find((c: any) => (c._id || c.id)?.toString() === targetClientId)),
                matter: res?.matter,
            });
            onClose();
        } catch (err: any) {
            setError(err.message || "Failed to move matter to the selected client.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div
            className="fixed inset-0 bg-black/60 z-[210] flex items-center justify-center p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="bg-[var(--card)] w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl p-6 border border-[var(--border)] animate-fade-in"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--border)] mb-4">
                    <div>
                        <h2 className="text-xl font-serif font-semibold text-[var(--foreground)] flex items-center gap-2">
                            <span>🔄</span> Move Matter to Another Client
                        </h2>
                        <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                            Reassign this matter from an incorrect client record to the right client.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] text-xl leading-none font-bold"
                    >
                        &times;
                    </button>
                </div>

                {/* Matter & Current Client Summary */}
                <div className="p-3.5 rounded-lg bg-[var(--muted)]/40 border border-[var(--border)] mb-4 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">Matter</span>
                        {matter.matterNumber && (
                            <span className="font-mono text-[11px] font-semibold text-[var(--primary)] dark:text-[var(--accent)]">
                                {matter.matterNumber}
                            </span>
                        )}
                    </div>
                    <div className="font-semibold text-sm text-[var(--foreground)]">{matter.title}</div>
                    <div className="pt-1.5 border-t border-[var(--border)] flex items-center justify-between gap-2">
                        <span className="text-[var(--muted-foreground)]">Current Client:</span>
                        <span className="font-semibold text-rose-600 dark:text-rose-400">{currentClientDisplay}</span>
                    </div>
                </div>

                {error && (
                    <div className="p-3 mb-4 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs">
                        ⚠️ {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                            Search Destination Client
                        </label>
                        <input
                            type="text"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Filter by client name, company, email, or client ID..."
                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                            Move To Client* ({candidateClients.length} available)
                        </label>
                        <select
                            required
                            value={targetClientId}
                            onChange={e => setTargetClientId(e.target.value)}
                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                        >
                            <option value="">-- Select the correct client --</option>
                            {candidateClients.map((c: any) => {
                                const cid = (c._id || c.id)?.toString();
                                const label = formatClientLabel(c);
                                const meta = [c.clientNumber, c.email].filter(Boolean).join(" • ");
                                return (
                                    <option key={cid} value={cid}>
                                        {label}{meta ? ` (${meta})` : ""}
                                    </option>
                                );
                            })}
                        </select>
                    </div>

                    <label className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-[var(--foreground)] cursor-pointer">
                        <input
                            type="checkbox"
                            checked={transferLinkedRecords}
                            onChange={e => setTransferLinkedRecords(e.target.checked)}
                            className="mt-0.5 accent-[var(--primary)]"
                        />
                        <span>
                            <strong>Also transfer linked matter records</strong> (documents, invoices, calendar events, and matter updates linked to this matter) so they move cleanly to the new client&apos;s portal and no longer appear under the previous client.
                        </span>
                    </label>

                    <div>
                        <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                            Reason / Audit Note (Optional)
                        </label>
                        <input
                            type="text"
                            value={reason}
                            onChange={e => setReason(e.target.value)}
                            placeholder="e.g. Matter was mistakenly created under wrong client profile"
                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                        />
                    </div>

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
                            disabled={submitting || !targetClientId}
                            className="px-5 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 disabled:opacity-50 transition-all"
                        >
                            {submitting ? "Moving Matter..." : "Confirm Move Client"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
