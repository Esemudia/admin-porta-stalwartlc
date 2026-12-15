import { useState, useEffect } from "react";
import {
    requestDocumentAlteration,
    type DocumentAlterationActionType,
} from "../api";
import { DOCUMENT_CATEGORIES, normalizeDocumentCategory, getDocumentCategoryMeta } from "../data";

interface DocumentAlterationModalProps {
    doc: any;
    initialAction?: DocumentAlterationActionType;
    mattersList?: any[];
    onClose: () => void;
    onSubmitted: (message: string) => void;
}

function toDateInputValue(value?: any): string {
    if (!value) return "";
    const str = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    const d = new Date(str);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString().slice(0, 10);
}

function normalizeCategory(category?: string): string {
    return normalizeDocumentCategory(category);
}

export default function DocumentAlterationModal({
    doc,
    initialAction = "edit",
    mattersList = [],
    onClose,
    onSubmitted,
}: DocumentAlterationModalProps) {
    const [actionType, setActionType] = useState<DocumentAlterationActionType>(initialAction);
    const [name, setName] = useState<string>(doc?.name || "");
    const [category, setCategory] = useState<string>(normalizeCategory(doc?.category));
    const [filingdate, setFilingdate] = useState<string>(
        toDateInputValue(doc?.filingdate || doc?.filing_date || doc?.filingDate),
    );
    const [matterId, setMatterId] = useState<string>(doc?.matterId?.toString() || "");
    const [description, setDescription] = useState<string>(doc?.description || "");
    const [alterationDetails, setAlterationDetails] = useState<string>("");
    const [replacementFile, setReplacementFile] = useState<File | null>(null);
    const [reason, setReason] = useState<string>("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        setActionType(initialAction);
        setName(doc?.name || "");
        setCategory(normalizeCategory(doc?.category));
        setFilingdate(toDateInputValue(doc?.filingdate || doc?.filing_date || doc?.filingDate));
        setMatterId(doc?.matterId?.toString() || "");
        setDescription(doc?.description || "");
        setAlterationDetails("");
        setReplacementFile(null);
        setReason("");
        setError("");
    }, [doc, initialAction]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        if (!reason.trim()) {
            setError("Please provide a reason for this alteration request.");
            return;
        }

        if (actionType === "replace_file" && !replacementFile) {
            setError("Please select the replacement file to upload.");
            return;
        }

        if (replacementFile && replacementFile.size > 20 * 1024 * 1024) {
            setError("Replacement file exceeds the 20MB limit.");
            return;
        }

        if (actionType === "other" && !alterationDetails.trim()) {
            setError("Please describe the exact alteration you are requesting.");
            return;
        }

        const proposedChanges: Record<string, any> = {};
        if (actionType === "edit" || actionType === "replace_file" || actionType === "other") {
            if (name.trim() && name.trim() !== doc.name) {
                proposedChanges.name = name.trim();
            }
            if (category !== normalizeCategory(doc.category)) {
                proposedChanges.category = category;
            }
            const origDate = toDateInputValue(doc?.filingdate || doc?.filing_date || doc?.filingDate);
            if (filingdate && filingdate !== origDate) {
                proposedChanges.filingdate = filingdate;
            }
            if (mattersList.length > 0 && matterId && matterId !== (doc?.matterId?.toString() || "")) {
                proposedChanges.matterId = matterId;
            }
            if (description.trim() !== (doc?.description || "").trim()) {
                proposedChanges.description = description.trim();
            }
        }

        if (actionType === "edit" && Object.keys(proposedChanges).length === 0 && !replacementFile) {
            setError("Please modify at least one field before submitting an edit request.");
            return;
        }

        setSubmitting(true);
        try {
            const res = await requestDocumentAlteration(
                doc._id || doc.id,
                {
                    actionType,
                    reason: reason.trim(),
                    proposedChanges,
                    alterationDetails: alterationDetails.trim() || undefined,
                },
                actionType === "replace_file" ? replacementFile : null,
            );
            onSubmitted(
                res?.message ||
                    "Alteration request submitted. Changes will take effect once approved by an Administrator.",
            );
        } catch (err: any) {
            setError(err.message || "Failed to submit alteration request.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-[var(--card)] w-full max-w-lg rounded-xl shadow-2xl p-6 border border-[var(--border)] max-h-[90vh] overflow-y-auto">
                <div className="flex items-start justify-between pb-4 border-b border-[var(--border)] mb-4">
                    <div>
                        <h2 className="text-lg font-serif font-semibold text-[var(--foreground)]">
                            Request Document Alteration
                        </h2>
                        <p className="text-xs text-[var(--muted-foreground)] mt-0.5 truncate max-w-sm">
                            {doc?.name} ({doc?.documentNumber || "DOC"})
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] text-xl font-bold leading-none"
                    >
                        &times;
                    </button>
                </div>

                {/* Compliance Notice */}
                <div className="p-3 mb-4 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs flex items-start gap-2">
                    <span className="text-sm shrink-0">🔒</span>
                    <span>
                        Once uploaded, documents are locked against direct changes. Submitting this request notifies an Administrator, who must approve it before any change is applied.
                    </span>
                </div>

                {error && (
                    <div className="p-3 mb-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500 text-xs flex items-center gap-2">
                        <span>⚠️</span>
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Action Type Selector */}
                    <div>
                        <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1.5">
                            Alteration Type*
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {(
                                [
                                    { id: "edit", label: "✏️ Edit" },
                                    { id: "replace_file", label: "📎 Replace File" },
                                    { id: "delete", label: "🗑️ Delete" },
                                    { id: "other", label: "📝 Other" },
                                ] as const
                            ).map(tab => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => {
                                        setActionType(tab.id);
                                        setError("");
                                    }}
                                    className={`px-2.5 py-2 rounded-md text-xs font-medium border transition-all ${
                                        actionType === tab.id
                                            ? tab.id === "delete"
                                                ? "bg-red-600 text-white border-red-600 shadow-sm"
                                                : "bg-[var(--primary)] text-white border-[var(--primary)] shadow-sm"
                                            : "bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]"
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Delete Warning */}
                    {actionType === "delete" && (
                        <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500 text-xs space-y-1">
                            <div className="font-semibold">Permanent Vault Deletion Request</div>
                            <div>
                                If approved by an Administrator, <strong>{doc?.name}</strong> ({doc?.documentNumber || "N/A"}) will be permanently removed from the document vault.
                            </div>
                        </div>
                    )}

                    {/* Replacement File Upload */}
                    {actionType === "replace_file" && (
                        <div>
                            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                New Replacement File (max 20MB)*
                            </label>
                            <input
                                required
                                type="file"
                                onChange={e => setReplacementFile(e.target.files?.[0] || null)}
                                className="w-full text-sm outline-none file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-[var(--primary)] file:text-white hover:file:brightness-110 border border-[var(--border)] rounded-md p-1 bg-[var(--background)]"
                            />
                            <p className="text-[11px] text-[var(--muted-foreground)] mt-1">
                                Current file: <span className="font-mono">{doc?.originalFileName || "N/A"}</span> (v{doc?.currentVersion || 1} → v{(doc?.currentVersion || 1) + 1} upon approval)
                            </p>
                        </div>
                    )}

                    {/* Metadata Fields for Edit / Replace File */}
                    {(actionType === "edit" || actionType === "replace_file") && (
                        <>
                            <div>
                                <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                    Document Title
                                </label>
                                <input
                                    required
                                    value={name}
                                    onChange={e => setName(e.target.value)}
                                    className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                        Category
                                    </label>
                                    <select
                                        value={category}
                                        onChange={e => setCategory(e.target.value)}
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    >
                                        {DOCUMENT_CATEGORIES.map(cat => {
                                            const meta = getDocumentCategoryMeta(cat);
                                            return (
                                                <option key={cat} value={cat}>
                                                    {meta.icon} {cat}
                                                </option>
                                            );
                                        })}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                        Filing Date
                                    </label>
                                    <input
                                        type="date"
                                        value={filingdate}
                                        onChange={e => setFilingdate(e.target.value)}
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>
                            </div>

                            {mattersList.length > 0 && (
                                <div>
                                    <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                        Linked Practice Matter
                                    </label>
                                    <select
                                        value={matterId}
                                        onChange={e => setMatterId(e.target.value)}
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    >
                                        {mattersList.map((m: any) => (
                                            <option key={m._id || m.id} value={m._id || m.id}>
                                                {m.matterNumber ? `[${m.matterNumber}] ` : ""}
                                                {m.title}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                    Description / Notes
                                </label>
                                <textarea
                                    rows={2}
                                    value={description}
                                    onChange={e => setDescription(e.target.value)}
                                    placeholder="Optional document description..."
                                    className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] resize-none"
                                />
                            </div>
                        </>
                    )}

                    {/* Other Alteration Details */}
                    {actionType === "other" && (
                        <div>
                            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                Alteration Details*
                            </label>
                            <textarea
                                required
                                rows={3}
                                value={alterationDetails}
                                onChange={e => setAlterationDetails(e.target.value)}
                                placeholder="Describe the specific change requested (e.g., confidentiality reclassification, sealing, archiving, etc.)..."
                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] resize-none"
                            />
                        </div>
                    )}

                    {/* Mandatory Reason */}
                    <div>
                        <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                            Reason for Alteration*
                        </label>
                        <textarea
                            required
                            rows={2}
                            value={reason}
                            onChange={e => setReason(e.target.value)}
                            placeholder="Explain why this alteration is required for administrative review..."
                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] resize-none"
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
                            disabled={submitting}
                            className={`px-5 py-2 text-white text-sm font-medium rounded shadow-sm hover:brightness-110 disabled:opacity-50 transition-all ${
                                actionType === "delete" ? "bg-red-600" : "bg-[var(--primary)]"
                            }`}
                        >
                            {submitting ? "Submitting Request..." : "Submit for Admin Approval"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
