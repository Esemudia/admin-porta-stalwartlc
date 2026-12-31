import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { getAuthenticatedFileUrl } from "../../auth";
import {
    fetchDocuments,
    fetchMatters,
    uploadDocument,
    updateDocumentCategory,
    bulkUpdateDocumentCategory,
    fetchDocumentAlterationRequests,
    approveDocumentAlteration,
    rejectDocumentAlteration,
    cancelDocumentAlteration,
    type DocumentAlterationActionType,
    type DocumentAlterationRequestItem,
} from "../../api";
import { getSession } from "../../auth";
import PdfViewer from "../../components/PdfViewer";
import DocxViewer from "../../components/DocxViewer";
import DocumentAlterationModal from "../../components/DocumentAlterationModal";
import { DOCUMENT_CATEGORIES, normalizeDocumentCategory, getDocumentCategoryMeta, type DocumentCategory } from "../../data";

export default function Documents() {
    const [searchParams, setSearchParams] = useSearchParams();
    const session = getSession();
    const isLawyer = session?.role === "lawyer";
    const isAdmin = session?.role === "super_admin" || session?.role === "exec_secretary";

    const [activeView, setActiveView] = useState<"vault" | "requests">(
        searchParams.get("tab") === "requests" ? "requests" : "vault",
    );
    const [requestFilter, setRequestFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");

    const [searchTerm, setSearchTerm] = useState("");
    const [categoryFilter, setCategoryFilter] = useState<"all" | DocumentCategory>("all");
    const [docsList, setDocsList] = useState<any[]>([]);
    const [mattersList, setMattersList] = useState<any[]>([]);
    const [alterationRequests, setAlterationRequests] = useState<DocumentAlterationRequestItem[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadingState, setUploadingState] = useState(false);
    const [uploadError, setUploadError] = useState("");
    const [loading, setLoading] = useState(true);
    const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
    const [updatingCategoryDocId, setUpdatingCategoryDocId] = useState<string | null>(null);
    const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
    const [bulkTargetCategory, setBulkTargetCategory] = useState<DocumentCategory>("Court Processes");
    const [bulkMoving, setBulkMoving] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    const [newDoc, setNewDoc] = useState({ name: "", caseId: "", type: "Court Processes", filingdate: "" });
    const [selectedFile, setSelectedFile] = useState<File | null>(null);

    const [alterationTarget, setAlterationTarget] = useState<{
        doc: any;
        initialAction: DocumentAlterationActionType;
    } | null>(null);

    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [previewName, setPreviewName] = useState<string>("");
    const [actionMsg, setActionMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

    const showToast = (text: string, type: "success" | "error" = "success") => {
        setActionMsg({ text, type });
        setTimeout(() => setActionMsg(null), 4500);
    };

    const handleDirectCategoryChange = async (doc: any, nextCategory: DocumentCategory) => {
        const docId = (doc._id || doc.id)?.toString();
        if (!docId || normalizeDocumentCategory(doc.category) === nextCategory) return;
        setUpdatingCategoryDocId(docId);
        try {
            const res = await updateDocumentCategory(docId, nextCategory);
            if (res?.requiresApproval === false && res?.document) {
                setDocsList(prev =>
                    prev.map(item =>
                        (item._id || item.id)?.toString() === docId
                            ? { ...item, category: nextCategory }
                            : item,
                    ),
                );
                showToast(res.message || `Updated "${doc.name}" category to ${nextCategory}.`);
            } else {
                showToast(res?.message || `Category change request submitted for Admin approval.`);
                await loadAll();
            }
        } catch (err: any) {
            showToast(err.message || "Failed to update document category.", "error");
        } finally {
            setUpdatingCategoryDocId(null);
        }
    };

    const toggleDocSelection = (docId: string) => {
        setSelectedDocIds(prev =>
            prev.includes(docId) ? prev.filter(id => id !== docId) : [...prev, docId],
        );
    };

    const handleBulkMoveCategory = async () => {
        if (selectedDocIds.length === 0) return;
        setBulkMoving(true);
        try {
            const res = await bulkUpdateDocumentCategory(selectedDocIds, bulkTargetCategory);
            const movedSet = new Set(selectedDocIds);
            setDocsList(prev =>
                prev.map(item =>
                    movedSet.has((item._id || item.id)?.toString())
                        ? { ...item, category: bulkTargetCategory }
                        : item,
                ),
            );
            setSelectedDocIds([]);
            showToast(res?.message || `Moved ${movedSet.size} documents to ${bulkTargetCategory}.`);
        } catch (err: any) {
            showToast(err.message || "Failed to move selected documents.", "error");
        } finally {
            setBulkMoving(false);
        }
    };

    const loadAll = useCallback(async () => {
        try {
            const [d, m, reqs] = await Promise.all([
                fetchDocuments(),
                fetchMatters(),
                fetchDocumentAlterationRequests("all").catch(() => []),
            ]);
            setMattersList(m || []);
            setAlterationRequests(Array.isArray(reqs) ? reqs : []);

            // Defense in depth: if lawyer, verify document belongs to lawyer's assigned cases
            if (isLawyer && m) {
                const assignedMatterIds = new Set(
                    m
                        .flatMap((matter: any) => [
                            matter._id?.toString(),
                            matter.id?.toString(),
                            matter.matterNumber,
                        ])
                        .filter(Boolean),
                );
                const scopedDocs = (d || []).filter((doc: any) => {
                    const mid = doc.matterId?.toString();
                    return !mid || assignedMatterIds.has(mid);
                });
                setDocsList(scopedDocs);
            } else {
                setDocsList(d || []);
            }

            if (m && m.length > 0) {
                setNewDoc(prev => (prev.caseId ? prev : { ...prev, caseId: m[0]._id || m[0].id }));
            }
        } catch (err) {
            console.error("Error loading documents or matters:", err);
        } finally {
            setLoading(false);
        }
    }, [isLawyer]);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    useEffect(() => {
        if (searchParams.get("tab") === "requests") {
            setActiveView("requests");
        }
    }, [searchParams]);

    const switchView = (view: "vault" | "requests") => {
        setActiveView(view);
        if (view === "requests") {
            setSearchParams({ tab: "requests" });
        } else {
            setSearchParams({});
        }
    };

    const handleUpload = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedFile) {
            setUploadError("Please select a physical file to upload.");
            return;
        }
        if (selectedFile.size > 20 * 1024 * 1024) {
            setUploadError("File size exceeds 20MB limit.");
            return;
        }
        if (!newDoc.caseId) {
            setUploadError("Please select a valid matter for this document.");
            return;
        }

        setUploadingState(true);
        setUploadError("");

        try {
            await uploadDocument(
                {
                    name: newDoc.name,
                    documentNumber: `STW-DOC-00${docsList.length + 50}`,
                    category: newDoc.type,
                    matterId: newDoc.caseId,
                    filingdate: newDoc.filingdate,
                },
                selectedFile,
            );

            setIsUploading(false);
            setSelectedFile(null);
            setNewDoc(prev => ({ ...prev, name: "", filingdate: "" }));
            showToast("Document uploaded and locked in vault. Future alterations will require Admin approval.");
            await loadAll();
        } catch (err: any) {
            console.error("Upload failed:", err);
            setUploadError(err.message || "Failed to upload document to case.");
        } finally {
            setUploadingState(false);
        }
    };

    const handleApproveRequest = async (req: DocumentAlterationRequestItem) => {
        if (
            req.actionType === "delete" &&
            !window.confirm(
                `Approve permanent deletion of "${req.documentName || "this document"}"? This action cannot be undone.`,
            )
        ) {
            return;
        }
        setProcessingRequestId(req._id);
        try {
            await approveDocumentAlteration(req._id);
            showToast(
                req.actionType === "delete"
                    ? `Deletion approved. "${req.documentName}" has been removed from the vault.`
                    : `Alteration request approved and applied to "${req.documentName}".`,
            );
            await loadAll();
        } catch (err: any) {
            showToast(err.message || "Failed to approve alteration request.", "error");
        } finally {
            setProcessingRequestId(null);
        }
    };

    const handleRejectRequest = async (req: DocumentAlterationRequestItem) => {
        const reason = window.prompt(
            "Reason for rejecting this alteration request (optional):",
            "Alteration does not meet firm compliance requirements.",
        );
        if (reason === null) return;
        setProcessingRequestId(req._id);
        try {
            await rejectDocumentAlteration(req._id, reason);
            showToast(`Alteration request for "${req.documentName}" rejected. Document remains unchanged.`);
            await loadAll();
        } catch (err: any) {
            showToast(err.message || "Failed to reject alteration request.", "error");
        } finally {
            setProcessingRequestId(null);
        }
    };

    const handleCancelRequest = async (req: DocumentAlterationRequestItem) => {
        if (!window.confirm("Cancel this pending alteration request?")) return;
        setProcessingRequestId(req._id);
        try {
            await cancelDocumentAlteration(req._id);
            showToast("Alteration request cancelled.");
            await loadAll();
        } catch (err: any) {
            showToast(err.message || "Failed to cancel alteration request.", "error");
        } finally {
            setProcessingRequestId(null);
        }
    };

    const getMatterDisplayName = (matterId?: string) => {
        if (!matterId) return "N/A";
        const found = mattersList.find(
            m => m._id === matterId || m.id === matterId || m.matterNumber === matterId,
        );
        if (found) {
            return `${found.matterNumber || ""} - ${found.title}`;
        }
        return matterId;
    };

    const getNormalizedCategory = (category?: string): DocumentCategory => {
        return normalizeDocumentCategory(category);
    };

    const getRawFilingDate = (doc: any): string => {
        return doc.filing_date || doc.filingdate || doc.filingDate || "";
    };

    const formatFilingDate = (value?: any): string => {
        if (!value) return "—";
        const trimmed = String(value).trim();
        if (!trimmed) return "—";
        const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
        const parsed = dateOnlyMatch
            ? new Date(Number(dateOnlyMatch[1]), Number(dateOnlyMatch[2]) - 1, Number(dateOnlyMatch[3]))
            : new Date(trimmed);
        if (Number.isNaN(parsed.getTime())) return trimmed;
        return parsed.toLocaleDateString(undefined, {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    const formatActionLabel = (actionType: DocumentAlterationActionType) => {
        switch (actionType) {
            case "delete":
                return { label: "DELETE", classes: "bg-red-500/15 text-red-500 border-red-500/30" };
            case "replace_file":
                return { label: "REPLACE FILE", classes: "bg-purple-500/15 text-purple-500 border-purple-500/30" };
            case "other":
                return { label: "OTHER", classes: "bg-slate-500/15 text-slate-400 border-slate-500/30" };
            default:
                return { label: "EDIT", classes: "bg-blue-500/15 text-blue-500 border-blue-500/30" };
        }
    };

    const formatStatusBadge = (status: string) => {
        switch (status) {
            case "approved":
                return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
            case "rejected":
                return "bg-red-500/15 text-red-500 border-red-500/30";
            case "cancelled":
                return "bg-slate-500/15 text-slate-400 border-slate-500/30";
            default:
                return "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30";
        }
    };

    const pendingRequests = alterationRequests.filter(r => r.status === "pending");
    const pendingByDocId = new Map<string, DocumentAlterationRequestItem[]>();
    for (const r of pendingRequests) {
        const key = r.documentId?.toString();
        if (!key) continue;
        const existing = pendingByDocId.get(key) || [];
        existing.push(r);
        pendingByDocId.set(key, existing);
    }

    const getDocSortTimestamp = (d: any): number => {
        const raw = d?.createdAt || d?.filingdate || d?.filing_date || d?.filingDate || d?.updatedAt;
        if (raw) {
            const ts = new Date(raw).getTime();
            if (!Number.isNaN(ts)) return ts;
        }
        const idStr = (d?._id || d?.id || "").toString();
        if (/^[a-fA-F0-9]{24}$/.test(idStr)) {
            return parseInt(idStr.slice(0, 8), 16) * 1000;
        }
        return 0;
    };

    const filteredDocs = docsList
        .filter((d: any) => {
            const normalized = getNormalizedCategory(d.category);
            if (categoryFilter !== "all" && normalized !== categoryFilter) {
                return false;
            }
            const term = searchTerm.trim().toLowerCase();
            if (!term) return true;
            const matterDisplay = getMatterDisplayName(d.matterId).toLowerCase();
            const rawFilingDate = getRawFilingDate(d).toString().toLowerCase();
            const formattedFilingDate = formatFilingDate(getRawFilingDate(d)).toLowerCase();
            return (
                (d.name || "").toLowerCase().includes(term) ||
                (d.matterId || "").toString().toLowerCase().includes(term) ||
                matterDisplay.includes(term) ||
                (d.category || "").toLowerCase().includes(term) ||
                normalized.toLowerCase().includes(term) ||
                (d.documentNumber || "").toLowerCase().includes(term) ||
                rawFilingDate.includes(term) ||
                formattedFilingDate.includes(term)
            );
        })
        .sort((a: any, b: any) => getDocSortTimestamp(b) - getDocSortTimestamp(a));

    const totalPages = Math.max(1, Math.ceil(filteredDocs.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * pageSize;
    const paginatedDocs = filteredDocs.slice(startIndex, startIndex + pageSize);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, categoryFilter, pageSize]);

    const filteredRequests = alterationRequests.filter(r => {
        if (requestFilter === "all") return true;
        return r.status === requestFilter;
    });

    const renderDiffValue = (field: string, value: any) => {
        if (value === undefined || value === null || value === "") return "—";
        if (field === "filingdate") return formatFilingDate(value);
        if (field === "matterId") return getMatterDisplayName(String(value));
        return String(value);
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-10">
            {/* Toast Notification */}
            {actionMsg && (
                <div
                    className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-lg shadow-xl text-xs font-semibold flex items-center gap-2 max-w-md ${
                        actionMsg.type === "success"
                            ? "bg-emerald-600 text-white shadow-emerald-600/30"
                            : "bg-red-600 text-white shadow-red-600/30"
                    }`}
                >
                    <span>{actionMsg.type === "success" ? "✓" : "⚠️"}</span>
                    <span>{actionMsg.text}</span>
                </div>
            )}

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3 flex-wrap">
                        <h1 className="font-serif text-3xl font-semibold text-[var(--foreground)]">Documents</h1>
                        {isLawyer && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/30">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                Assigned Cases Vault ({docsList.length})
                            </span>
                        )}
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)]">
                            🔒 Alterations Require Admin Approval
                        </span>
                    </div>
                    <p className="text-sm text-[var(--muted-foreground)] mt-1">
                        {isLawyer
                            ? "Documents and privileged files from legal matters assigned directly to you."
                            : "Central repository for all firm-wide document versions and legal files."}
                    </p>
                </div>

                <button
                    onClick={() => {
                        setUploadError("");
                        setIsUploading(true);
                    }}
                    className="px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 transition-all flex items-center justify-center gap-2"
                >
                    <span className="text-lg leading-none">+</span> Upload Document
                </button>
            </div>

            {/* Primary View Switcher: Vault vs Alteration Requests */}
            <div className="flex items-center justify-between flex-wrap gap-3 border-b border-[var(--border)] pb-3">
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => switchView("vault")}
                        className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                            activeView === "vault"
                                ? "bg-[var(--primary)] text-white shadow-sm"
                                : "bg-[var(--card)] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]"
                        }`}
                    >
                        📁 Document Vault ({docsList.length})
                    </button>
                    <button
                        onClick={() => switchView("requests")}
                        className={`px-4 py-2 text-sm font-medium rounded-md transition-all flex items-center gap-2 ${
                            activeView === "requests"
                                ? "bg-[var(--primary)] text-white shadow-sm"
                                : "bg-[var(--card)] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]"
                        }`}
                    >
                        <span>🛡️ {isAdmin ? "Approval Queue" : "Alteration Requests"}</span>
                        {pendingRequests.length > 0 && (
                            <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                    activeView === "requests"
                                        ? "bg-amber-400 text-slate-900"
                                        : "bg-amber-500 text-white"
                                }`}
                            >
                                {pendingRequests.length} Pending
                            </span>
                        )}
                    </button>
                </div>

                {isAdmin && pendingRequests.length > 0 && activeView === "vault" && (
                    <button
                        onClick={() => switchView("requests")}
                        className="text-xs px-3 py-1.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 font-medium hover:bg-amber-500/25 transition-colors"
                    >
                        ⚠️ {pendingRequests.length} document alteration{" "}
                        {pendingRequests.length === 1 ? "request" : "requests"} awaiting your approval →
                    </button>
                )}
            </div>

            {/* Document Upload Modal */}
            {isUploading && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-[var(--card)] w-full max-w-lg rounded-xl shadow-2xl p-6 border border-[var(--border)] relative">
                        <div className="flex items-center justify-between pb-4 border-b border-[var(--border)] mb-4">
                            <div>
                                <h2 className="text-lg font-serif font-semibold text-[var(--foreground)]">
                                    Upload Legal Document
                                </h2>
                                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                                    {isLawyer
                                        ? "Attach filings, evidence, or briefs to your assigned matters."
                                        : "Vault documents to practice matters with encrypted integrity."}
                                </p>
                            </div>
                            <button
                                onClick={() => setIsUploading(false)}
                                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] text-xl font-bold"
                            >
                                &times;
                            </button>
                        </div>

                        {uploadError && (
                            <div className="p-3 mb-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                                <span>⚠️</span>
                                <span>{uploadError}</span>
                            </div>
                        )}

                        <form onSubmit={handleUpload} className="space-y-4">
                            <div>
                                <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                    Select File (.pdf, .docx, .doc, images — max 20MB)*
                                </label>
                                <input
                                    required
                                    type="file"
                                    onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                                    className="w-full text-sm outline-none file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-[var(--primary)] file:text-white hover:file:brightness-110 border border-[var(--border)] rounded-md p-1 bg-[var(--background)]"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                    Document Title / Filename*
                                </label>
                                <input
                                    required
                                    value={newDoc.name}
                                    onChange={e => setNewDoc({ ...newDoc, name: e.target.value })}
                                    placeholder="e.g. Affidavit in Support of Motion..."
                                    className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                    {isLawyer ? "Target Assigned Case*" : "Target Practice Matter*"}
                                </label>
                                {mattersList.length === 0 ? (
                                    <div className="text-xs text-amber-500 p-2 bg-amber-500/10 border border-amber-500/20 rounded">
                                        No assigned matters found. Documents can only be uploaded to cases assigned to you.
                                    </div>
                                ) : (
                                    <select
                                        required
                                        value={newDoc.caseId}
                                        onChange={e => setNewDoc({ ...newDoc, caseId: e.target.value })}
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    >
                                        {mattersList.map((m: any) => (
                                            <option key={m._id || m.id} value={m._id || m.id}>
                                                {m.matterNumber ? `[${m.matterNumber}] ` : ""}
                                                {m.title}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                    Document Category
                                </label>
                                <select
                                    value={newDoc.type}
                                    onChange={e => setNewDoc({ ...newDoc, type: e.target.value })}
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
                                    Filing Date*
                                </label>
                                <input
                                    required
                                    value={newDoc.filingdate}
                                    onChange={e => setNewDoc({ ...newDoc, filingdate: e.target.value })}
                                    type="date"
                                    className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border)]">
                                <button
                                    type="button"
                                    onClick={() => setIsUploading(false)}
                                    className="px-4 py-2 border border-[var(--border)] text-sm rounded hover:bg-[var(--muted)] text-[var(--foreground)]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={uploadingState || mattersList.length === 0}
                                    className="px-5 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 disabled:opacity-50 transition-all flex items-center gap-2"
                                >
                                    {uploadingState ? "Uploading..." : "Upload Document"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Alteration Request Modal */}
            {alterationTarget && (
                <DocumentAlterationModal
                    doc={alterationTarget.doc}
                    initialAction={alterationTarget.initialAction}
                    mattersList={mattersList}
                    onClose={() => setAlterationTarget(null)}
                    onSubmitted={async msg => {
                        setAlterationTarget(null);
                        showToast(msg);
                        await loadAll();
                    }}
                />
            )}

            {/* Preview Modal */}
            {previewUrl && (
                <div className="fixed inset-0 bg-black/80 z-50 flex flex-col p-4 items-center justify-center backdrop-blur-md">
                    <div className="w-full max-w-5xl h-[85vh] bg-[var(--card)] rounded-lg shadow-2xl overflow-hidden flex flex-col border border-[var(--border)]">
                        <div className="flex items-center justify-between p-4 border-b border-[var(--border)] bg-[var(--muted)]/50">
                            <h2 className="font-semibold text-[var(--foreground)] pr-4 truncate font-serif text-lg">
                                Preview: {previewName}
                            </h2>
                            <button
                                onClick={() => {
                                    setPreviewUrl(null);
                                    setPreviewName("");
                                }}
                                className="px-4 py-1.5 bg-[var(--primary)] text-white text-sm rounded hover:brightness-110 shadow-sm transition-colors"
                            >
                                Close
                            </button>
                        </div>
                        <div className="flex-1 overflow-hidden relative">
                            {previewUrl.toLowerCase().endsWith(".pdf") ? (
                                <PdfViewer fileUrl={previewUrl} />
                            ) : previewUrl.toLowerCase().endsWith(".docx") ? (
                                <DocxViewer fileUrl={previewUrl} />
                            ) : (
                                <div className="p-10 text-center text-[var(--muted-foreground)] font-medium h-full flex flex-col items-center justify-center">
                                    <span className="text-4xl mb-4">📄</span>
                                    Preview not available in this embedded mode.
                                    <div className="mt-4">
                                        <a
                                            href={previewUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            download
                                            className="text-[var(--primary)] underline text-sm font-normal"
                                        >
                                            Download File
                                        </a>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ──────────────────────── VAULT VIEW ──────────────────────── */}
            {activeView === "vault" && (
                <>
                    {/* Search and Category Filter Bar */}
                    <div className="flex flex-col md:flex-row gap-4 mb-6 items-stretch md:items-center justify-between">
                        <div className="flex-1 relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] opacity-70">
                                🔍
                            </span>
                            <input
                                type="text"
                                placeholder="Search documents by title, case ID, category, or document number..."
                                className="w-full bg-[var(--card)] border border-[var(--border)] rounded-md pl-10 pr-4 py-2 text-sm outline-none focus:border-[var(--primary)] transition-colors"
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <select
                                value={categoryFilter}
                                onChange={e => setCategoryFilter(e.target.value as "all" | DocumentCategory)}
                                className="bg-[var(--card)] border border-[var(--border)] rounded-md px-3 py-2 text-xs font-medium text-[var(--foreground)] outline-none focus:border-[var(--primary)] cursor-pointer min-w-[200px]"
                            >
                                <option value="all">All Categories ({docsList.length})</option>
                                {DOCUMENT_CATEGORIES.map(cat => {
                                    const meta = getDocumentCategoryMeta(cat);
                                    const count = docsList.filter(d => getNormalizedCategory(d.category) === cat).length;
                                    return (
                                        <option key={cat} value={cat}>
                                            {meta.icon} {cat} ({count})
                                        </option>
                                    );
                                })}
                            </select>
                            {categoryFilter !== "all" && (
                                <button
                                    type="button"
                                    onClick={() => setCategoryFilter("all")}
                                    className="px-2.5 py-2 text-xs border border-[var(--border)] rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Bulk Move Category Bar (Administrators) */}
                    {isAdmin && selectedDocIds.length > 0 && (
                        <div className="mb-4 p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-3">
                            <div className="text-xs font-medium text-[var(--foreground)] flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded-full bg-[var(--primary)] text-white font-mono text-[11px] font-bold">
                                    {selectedDocIds.length}
                                </span>
                                <span>
                                    {selectedDocIds.length === 1 ? "document" : "documents"} selected — move to proper category:
                                </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={bulkTargetCategory}
                                    onChange={e => setBulkTargetCategory(e.target.value as DocumentCategory)}
                                    className="bg-[var(--card)] border border-[var(--border)] rounded px-3 py-1.5 text-xs font-medium text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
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
                                <button
                                    type="button"
                                    disabled={bulkMoving}
                                    onClick={handleBulkMoveCategory}
                                    className="px-3.5 py-1.5 bg-[var(--primary)] text-white text-xs font-semibold rounded shadow-sm hover:brightness-110 disabled:opacity-50"
                                >
                                    {bulkMoving ? "Moving..." : `📂 Move to ${bulkTargetCategory}`}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedDocIds([])}
                                    className="px-2.5 py-1.5 border border-[var(--border)] text-xs rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)]"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Documents Table */}
                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm overflow-hidden">
                        {loading ? (
                            <div className="p-12 text-center text-[var(--muted-foreground)] text-sm">
                                Loading documents vault...
                            </div>
                        ) : docsList.length === 0 ? (
                            <div className="p-12 text-center text-[var(--muted-foreground)] text-sm">
                                {isLawyer
                                    ? "No documents found for your assigned cases. Use '+ Upload Document' above to add documents to your cases."
                                    : "No documents stored in the practice vault."}
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm border-collapse">
                                    <thead>
                                        <tr className="border-b border-[var(--border)] bg-[var(--muted)]/50 text-[11px] font-mono font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                                            {isAdmin && (
                                                <th className="py-3.5 pl-4 pr-1 w-8">
                                                    <input
                                                        type="checkbox"
                                                        aria-label="Select all documents on this page"
                                                        checked={
                                                            paginatedDocs.length > 0 &&
                                                            paginatedDocs.every((d: any) =>
                                                                selectedDocIds.includes((d._id || d.id)?.toString()),
                                                            )
                                                        }
                                                        onChange={e => {
                                                            const pageIds = paginatedDocs.map((d: any) => (d._id || d.id)?.toString());
                                                            if (e.target.checked) {
                                                                setSelectedDocIds(prev => Array.from(new Set([...prev, ...pageIds])));
                                                            } else {
                                                                const removeSet = new Set(pageIds);
                                                                setSelectedDocIds(prev => prev.filter(id => !removeSet.has(id)));
                                                            }
                                                        }}
                                                        className="accent-[var(--primary)] cursor-pointer"
                                                    />
                                                </th>
                                            )}
                                            <th className="py-3.5 px-4">File Name</th>
                                            <th className="py-3.5 px-4">Matter Reference</th>
                                            <th className="py-3.5 px-4">Category</th>
                                            <th className="py-3.5 px-4 whitespace-nowrap">Date Filed</th>
                                            <th className="py-3.5 px-4 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--border)]">
                                        {filteredDocs.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={isAdmin ? 6 : 5}
                                                    className="p-10 text-center text-sm text-[var(--muted-foreground)]"
                                                >
                                                    No documents match your current search or category filter.
                                                </td>
                                            </tr>
                                        ) : (
                                            paginatedDocs.map((d: any) => {
                                                const docIdStr = (d._id || d.id)?.toString();
                                                const catMeta = getDocumentCategoryMeta(d.category);
                                                const matterDisplay = getMatterDisplayName(d.matterId);
                                                const rawFilingDate = getRawFilingDate(d);
                                                const formattedDate = formatFilingDate(rawFilingDate);
                                                const docPendingReqs = pendingByDocId.get(docIdStr) || [];

                                                return (
                                                    <tr
                                                        key={docIdStr}
                                                        className={`hover:bg-[var(--muted)]/30 transition-colors group ${
                                                            selectedDocIds.includes(docIdStr) ? "bg-amber-500/5" : ""
                                                        }`}
                                                    >
                                                        {isAdmin && (
                                                            <td className="py-3.5 pl-4 pr-1 w-8">
                                                                <input
                                                                    type="checkbox"
                                                                    aria-label={`Select ${d.name}`}
                                                                    checked={selectedDocIds.includes(docIdStr)}
                                                                    onChange={() => toggleDocSelection(docIdStr)}
                                                                    className="accent-[var(--primary)] cursor-pointer"
                                                                />
                                                            </td>
                                                        )}
                                                        <td className="py-3.5 px-4 max-w-[300px]">
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                <span
                                                                    className={`w-9 h-9 rounded-lg flex items-center justify-center text-base shrink-0 border ${catMeta.iconBoxClass}`}
                                                                >
                                                                    {catMeta.icon}
                                                                </span>
                                                                <div className="min-w-0">
                                                                    <div
                                                                        className="font-medium text-[var(--foreground)] truncate"
                                                                        title={d.name}
                                                                    >
                                                                        {d.name}
                                                                    </div>
                                                                    <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted-foreground)] mt-0.5 truncate">
                                                                        V.{d.currentVersion || 1} •{" "}
                                                                        {d.documentNumber || "REF-DOC"}
                                                                    </div>
                                                                    {docPendingReqs.length > 0 && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => switchView("requests")}
                                                                            className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-colors"
                                                                        >
                                                                            ⏳ {docPendingReqs.length} Pending{" "}
                                                                            {docPendingReqs.length === 1
                                                                                ? formatActionLabel(docPendingReqs[0].actionType).label
                                                                                : "Requests"}
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </td>

                                                        <td className="py-3.5 px-4 max-w-[240px]">
                                                            <div
                                                                className="font-medium text-xs text-[var(--foreground)] truncate"
                                                                title={matterDisplay}
                                                            >
                                                                {matterDisplay}
                                                            </div>
                                                            <div className="text-[11px] font-mono text-[var(--muted-foreground)] mt-0.5 truncate">
                                                                {d.matterId || "Unlinked"}
                                                            </div>
                                                        </td>

                                                        <td className="py-3.5 px-4 whitespace-nowrap">
                                                            {isAdmin ? (
                                                                <select
                                                                    aria-label={`Change category for ${d.name}`}
                                                                    value={catMeta.label}
                                                                    disabled={updatingCategoryDocId === (d._id || d.id)?.toString()}
                                                                    onChange={e =>
                                                                        handleDirectCategoryChange(
                                                                            d,
                                                                            e.target.value as DocumentCategory,
                                                                        )
                                                                    }
                                                                    className={`text-xs px-2.5 py-1 rounded-full font-medium border outline-none cursor-pointer transition-all disabled:opacity-60 ${catMeta.badgeClass}`}
                                                                    title="Click to re-categorize this document"
                                                                >
                                                                    {DOCUMENT_CATEGORIES.map(cat => {
                                                                        const meta = getDocumentCategoryMeta(cat);
                                                                        return (
                                                                            <option
                                                                                key={cat}
                                                                                value={cat}
                                                                                className="bg-[var(--card)] text-[var(--foreground)]"
                                                                            >
                                                                                {meta.icon} {cat}
                                                                            </option>
                                                                        );
                                                                    })}
                                                                </select>
                                                            ) : (
                                                                <span
                                                                    className={`text-xs px-2.5 py-1 rounded-full font-medium border inline-flex items-center gap-1.5 ${catMeta.badgeClass}`}
                                                                >
                                                                    <span>{catMeta.icon}</span>
                                                                    {catMeta.label}
                                                                </span>
                                                            )}
                                                        </td>

                                                        <td className="py-3.5 px-4 whitespace-nowrap">
                                                            <span
                                                                className={`font-mono text-xs ${
                                                                    rawFilingDate
                                                                        ? "text-[var(--foreground)]"
                                                                        : "text-[var(--muted-foreground)]"
                                                                }`}
                                                            >
                                                                {formattedDate}
                                                            </span>
                                                        </td>

                                                        <td className="py-3.5 px-4 whitespace-nowrap text-right">
                                                            <div className="inline-flex items-center gap-1.5">
                                                                {d.fileUrl ? (
                                                                    <button
                                                                        onClick={() => {
                                                                            setPreviewUrl(getAuthenticatedFileUrl(d.fileUrl));
                                                                            setPreviewName(d.name || d.documentNumber);
                                                                        }}
                                                                        className="px-3 py-1.5 bg-[var(--primary)] text-white text-xs rounded-md font-medium shadow-sm hover:brightness-110 transition-all cursor-pointer"
                                                                    >
                                                                        Preview
                                                                    </button>
                                                                ) : (
                                                                    <span className="inline-block px-2.5 py-1.5 bg-[var(--muted)] text-[var(--muted-foreground)] rounded-md font-medium text-xs border border-[var(--border)]">
                                                                        No File
                                                                    </span>
                                                                )}
                                                                <button
                                                                    onClick={() =>
                                                                        setAlterationTarget({
                                                                            doc: d,
                                                                            initialAction: "edit",
                                                                        })
                                                                    }
                                                                    title="Request Edit, File Replacement, or Other Alteration"
                                                                    className="px-2.5 py-1.5 text-xs rounded-md font-medium border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors cursor-pointer"
                                                                >
                                                                    Request Edit
                                                                </button>
                                                                <button
                                                                    onClick={() =>
                                                                        setAlterationTarget({
                                                                            doc: d,
                                                                            initialAction: "delete",
                                                                        })
                                                                    }
                                                                    title="Request Document Deletion (Admin Approval Required)"
                                                                    className="px-2.5 py-1.5 text-xs rounded-md font-medium border border-red-500/30 text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                                                                >
                                                                    Request Delete
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Pagination Footer */}
                        {!loading && filteredDocs.length > 0 && (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 border-t border-[var(--border)] bg-[var(--muted)]/25 text-xs">
                                <div className="flex flex-wrap items-center gap-3 text-[var(--muted-foreground)]">
                                    <span>
                                        Showing{" "}
                                        <strong className="text-[var(--foreground)]">
                                            {startIndex + 1}–{Math.min(startIndex + pageSize, filteredDocs.length)}
                                        </strong>{" "}
                                        of <strong className="text-[var(--foreground)]">{filteredDocs.length}</strong>{" "}
                                        {filteredDocs.length === 1 ? "document" : "documents"} (Newest first)
                                    </span>
                                    <label className="inline-flex items-center gap-1.5">
                                        <span>Per page:</span>
                                        <select
                                            value={pageSize}
                                            onChange={e => setPageSize(Number(e.target.value))}
                                            className="bg-[var(--card)] border border-[var(--border)] rounded px-2 py-1 text-xs text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
                                        >
                                            <option value={10}>10</option>
                                            <option value={20}>20</option>
                                            <option value={50}>50</option>
                                        </select>
                                    </label>
                                </div>

                                <div className="flex items-center gap-1.5 flex-wrap">
                                    <button
                                        type="button"
                                        disabled={safePage <= 1}
                                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                        className="px-3 py-1.5 rounded border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    >
                                        ← Prev
                                    </button>

                                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                                        .filter(p => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
                                        .reduce<Array<number | "ellipsis">>((acc, p, idx, arr) => {
                                            if (idx > 0 && p - arr[idx - 1] > 1) acc.push("ellipsis");
                                            acc.push(p);
                                            return acc;
                                        }, [])
                                        .map((item, idx) =>
                                            item === "ellipsis" ? (
                                                <span key={`el-${idx}`} className="px-1.5 text-[var(--muted-foreground)]">
                                                    …
                                                </span>
                                            ) : (
                                                <button
                                                    key={item}
                                                    type="button"
                                                    onClick={() => setCurrentPage(item)}
                                                    className={`min-w-[30px] px-2.5 py-1.5 rounded border text-xs font-medium transition-colors ${
                                                        item === safePage
                                                            ? "bg-[var(--primary)] text-white border-[var(--primary)] shadow-sm"
                                                            : "bg-[var(--card)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]"
                                                    }`}
                                                >
                                                    {item}
                                                </button>
                                            ),
                                        )}

                                    <button
                                        type="button"
                                        disabled={safePage >= totalPages}
                                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                        className="px-3 py-1.5 rounded border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    >
                                        Next →
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* ──────────────────────── ALTERATION REQUESTS VIEW ──────────────────────── */}
            {activeView === "requests" && (
                <div className="space-y-4">
                    {/* Request Filter Pills */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5 p-1 bg-[var(--card)] border border-[var(--border)] rounded-lg">
                            {(
                                [
                                    {
                                        id: "pending",
                                        label: `Pending (${alterationRequests.filter(r => r.status === "pending").length})`,
                                    },
                                    {
                                        id: "approved",
                                        label: `Approved (${alterationRequests.filter(r => r.status === "approved").length})`,
                                    },
                                    {
                                        id: "rejected",
                                        label: `Rejected (${alterationRequests.filter(r => r.status === "rejected").length})`,
                                    },
                                    { id: "all", label: `All (${alterationRequests.length})` },
                                ] as const
                            ).map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setRequestFilter(tab.id)}
                                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                                        requestFilter === tab.id
                                            ? "bg-[var(--primary)] text-white shadow-sm"
                                            : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <p className="text-xs text-[var(--muted-foreground)]">
                            {isAdmin
                                ? "Review proposed document alterations and approve or reject them. Approved changes apply immediately."
                                : "Track the administrative approval status of your document alteration requests."}
                        </p>
                    </div>

                    {filteredRequests.length === 0 ? (
                        <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-12 text-center text-sm text-[var(--muted-foreground)]">
                            {requestFilter === "pending"
                                ? "No pending document alteration requests right now."
                                : "No alteration requests match the selected filter."}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {filteredRequests.map(req => {
                                const actionMeta = formatActionLabel(req.actionType);
                                const proposedEntries = Object.entries(req.proposedChanges || {}).filter(
                                    ([key]) => key !== "fileUrl" && key !== "currentVersion",
                                );
                                const isBusy = processingRequestId === req._id;

                                return (
                                    <div
                                        key={req._id}
                                        className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 shadow-sm space-y-4"
                                    >
                                        {/* Top Row */}
                                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                                            <div className="space-y-1.5">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span
                                                        className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${actionMeta.classes}`}
                                                    >
                                                        {actionMeta.label}
                                                    </span>
                                                    <span
                                                        className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${formatStatusBadge(req.status)}`}
                                                    >
                                                        {req.status}
                                                    </span>
                                                    <span className="text-xs font-mono text-[var(--muted-foreground)]">
                                                        {req.documentNumber || "DOC"}
                                                    </span>
                                                </div>
                                                <h3 className="text-base font-semibold text-[var(--foreground)]">
                                                    {req.documentName || "Untitled Document"}
                                                </h3>
                                                <div className="text-xs text-[var(--muted-foreground)] flex flex-wrap gap-x-4 gap-y-1">
                                                    <span>
                                                        Matter:{" "}
                                                        <strong className="text-[var(--foreground)]">
                                                            {getMatterDisplayName(req.matterId)}
                                                        </strong>
                                                    </span>
                                                    <span>
                                                        Requested by:{" "}
                                                        <strong className="text-[var(--foreground)]">
                                                            {req.requestedByName}
                                                        </strong>{" "}
                                                        ({req.requestedByRole.replace("_", " ")})
                                                    </span>
                                                    {req.createdAt && (
                                                        <span>
                                                            Submitted: {new Date(req.createdAt).toLocaleString()}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Actions */}
                                            <div className="flex items-center gap-2 shrink-0">
                                                {req.status === "pending" && isAdmin && (
                                                    <>
                                                        <button
                                                            disabled={isBusy}
                                                            onClick={() => handleApproveRequest(req)}
                                                            className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-md shadow-sm hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
                                                        >
                                                            {isBusy ? "Processing..." : "✓ Approve & Apply"}
                                                        </button>
                                                        <button
                                                            disabled={isBusy}
                                                            onClick={() => handleRejectRequest(req)}
                                                            className="px-4 py-2 border border-red-500/40 text-red-500 text-xs font-semibold rounded-md hover:bg-red-500/10 disabled:opacity-50 transition-colors cursor-pointer"
                                                        >
                                                            ✕ Reject
                                                        </button>
                                                    </>
                                                )}

                                                {req.status === "pending" && !isAdmin && (
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs text-amber-500 font-medium">
                                                            ⏳ Awaiting Admin Approval
                                                        </span>
                                                        <button
                                                            disabled={isBusy}
                                                            onClick={() => handleCancelRequest(req)}
                                                            className="px-3 py-1.5 border border-[var(--border)] text-xs text-[var(--muted-foreground)] hover:text-red-500 hover:border-red-500/30 rounded-md transition-colors cursor-pointer"
                                                        >
                                                            Cancel
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Reason */}
                                        <div className="p-3 rounded-lg bg-[var(--muted)]/40 border border-[var(--border)] text-xs">
                                            <span className="font-mono uppercase tracking-wider text-[10px] text-[var(--muted-foreground)] block mb-1">
                                                Reason Provided
                                            </span>
                                            <p className="text-[var(--foreground)]">{req.reason}</p>
                                        </div>

                                        {/* Proposed Changes / Delete Target */}
                                        {req.actionType === "delete" ? (
                                            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-500">
                                                <strong>Requested Action:</strong> Permanently delete{" "}
                                                <span className="font-mono">{req.documentName}</span> (
                                                {req.previousValues?.originalFileName || req.documentNumber}) from the
                                                vault.
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                {proposedEntries.length > 0 && (
                                                    <div className="rounded-lg border border-[var(--border)] overflow-hidden">
                                                        <div className="bg-[var(--muted)]/50 px-3 py-2 text-[10px] font-mono uppercase tracking-wider text-[var(--muted-foreground)]">
                                                            Proposed Changes
                                                        </div>
                                                        <div className="divide-y divide-[var(--border)] text-xs">
                                                            {proposedEntries.map(([field, nextVal]) => (
                                                                <div
                                                                    key={field}
                                                                    className="px-3 py-2 grid grid-cols-1 sm:grid-cols-3 gap-2 items-center"
                                                                >
                                                                    <span className="font-mono text-[11px] uppercase text-[var(--muted-foreground)]">
                                                                        {field === "originalFileName"
                                                                            ? "Replacement File"
                                                                            : field === "filingdate"
                                                                              ? "Filing Date"
                                                                              : field === "alterationDetails"
                                                                                ? "Alteration Details"
                                                                                : field}
                                                                    </span>
                                                                    <span className="text-[var(--muted-foreground)] line-through truncate">
                                                                        {renderDiffValue(
                                                                            field,
                                                                            req.previousValues?.[field],
                                                                        )}
                                                                    </span>
                                                                    <span className="text-emerald-600 dark:text-emerald-400 font-medium truncate">
                                                                        → {renderDiffValue(field, nextVal)}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {req.proposedChanges?.fileUrl && (
                                                    <div className="flex items-center justify-between p-3 rounded-lg bg-purple-500/10 border border-purple-500/25 text-xs">
                                                        <span className="text-purple-600 dark:text-purple-400 font-medium">
                                                            📎 Staged replacement file ready for review (
                                                            {req.proposedChanges.originalFileName || "Attachment"})
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setPreviewUrl(getAuthenticatedFileUrl(req.proposedChanges?.fileUrl));
                                                                setPreviewName(
                                                                    `Proposed Replacement: ${req.proposedChanges?.originalFileName || req.documentName}`,
                                                                );
                                                            }}
                                                            className="px-3 py-1 bg-purple-600 text-white rounded font-medium hover:bg-purple-700 transition-colors cursor-pointer"
                                                        >
                                                            Preview Staged File
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Review Footer */}
                                        {req.status !== "pending" && (
                                            <div className="pt-2 border-t border-[var(--border)] text-xs text-[var(--muted-foreground)] flex flex-wrap gap-x-4 gap-y-1">
                                                {req.reviewedByName && (
                                                    <span>
                                                        Reviewed by:{" "}
                                                        <strong className="text-[var(--foreground)]">
                                                            {req.reviewedByName}
                                                        </strong>
                                                    </span>
                                                )}
                                                {req.reviewedAt && (
                                                    <span>At: {new Date(req.reviewedAt).toLocaleString()}</span>
                                                )}
                                                {req.reviewNote && (
                                                    <span>
                                                        Note:{" "}
                                                        <strong className="text-[var(--foreground)]">
                                                            {req.reviewNote}
                                                        </strong>
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
