import { useState, useEffect } from "react";
import { fetchDocuments, fetchMatters, uploadDocument } from "../../api";
import { getSession } from "../../auth";
import PdfViewer from "../../components/PdfViewer";
import DocxViewer from "../../components/DocxViewer";
import { DOCUMENT_CATEGORIES } from "../../data";

export default function Documents() {
    const session = getSession();
    const isLawyer = session?.role === 'lawyer';

    const [searchTerm, setSearchTerm] = useState("");
    const [categoryFilter, setCategoryFilter] = useState<'all' | 'Court Processes' | 'Exhibits'>('all');
    const [docsList, setDocsList] = useState<any[]>([]);
    const [mattersList, setMattersList] = useState<any[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadingState, setUploadingState] = useState(false);
    const [uploadError, setUploadError] = useState("");
    const [loading, setLoading] = useState(true);

    const [newDoc, setNewDoc] = useState({ name: "", caseId: "", type: "Court Processes", filingdate: "" });
    const [selectedFile, setSelectedFile] = useState<File | null>(null);

    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [previewName, setPreviewName] = useState<string>("");

    useEffect(() => {
        async function load() {
            try {
                const [d, m] = await Promise.all([fetchDocuments(), fetchMatters()]);
                setMattersList(m || []);

                // Defense in depth: if lawyer, verify document belongs to lawyer's assigned cases
                if (isLawyer && m) {
                    const assignedMatterIds = new Set(
                        m.flatMap((matter: any) => [
                            matter._id?.toString(),
                            matter.id?.toString(),
                            matter.matterNumber
                        ]).filter(Boolean)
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
                    setNewDoc(prev => ({ ...prev, caseId: m[0]._id || m[0].id }));
                }
            } catch (err) {
                console.error("Error loading documents or matters:", err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [isLawyer]);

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
            await uploadDocument({
                name: newDoc.name,
                documentNumber: `STW-DOC-00${docsList.length + 50}`,
                category: newDoc.type,
                matterId: newDoc.caseId,
                filingdate: newDoc.filingdate
            }, selectedFile);

            setIsUploading(false);
            setSelectedFile(null);
            setNewDoc(prev => ({ ...prev, name: "", filingdate: "" }));

            // Reload documents
            const updatedDocs = await fetchDocuments();
            setDocsList(updatedDocs || []);
        } catch (err: any) {
            console.error("Upload failed:", err);
            setUploadError(err.message || "Failed to upload document to case.");
        } finally {
            setUploadingState(false);
        }
    };

    const getMatterDisplayName = (matterId: string) => {
        if (!matterId) return "N/A";
        const found = mattersList.find(
            m => m._id === matterId || m.id === matterId || m.matterNumber === matterId
        );
        if (found) {
            return `${found.matterNumber || ''} - ${found.title}`;
        }
        return matterId;
    };



    const getNormalizedCategory = (category?: string): 'Court Processes' | 'Exhibits' => {
        const lower = (category || '').toLowerCase();
        if (lower.includes('exhibit') || lower.includes('evidence')) {
            return 'Exhibits';
        }
        return 'Court Processes';
    };

    const getRawFilingDate = (doc: any): string => {
        return doc.filing_date || doc.filingdate || doc.filingDate || "";
    };

    const formatFilingDate = (value?: string): string => {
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
            year: "numeric"
        });
    };

    const filteredDocs = docsList.filter((d: any) => {
        const normalized = getNormalizedCategory(d.category);
        if (categoryFilter !== 'all' && normalized !== categoryFilter) {
            return false;
        }
        const term = searchTerm.trim().toLowerCase();
        if (!term) return true;
        const matterDisplay = getMatterDisplayName(d.matterId).toLowerCase();
        const rawFilingDate = getRawFilingDate(d).toString().toLowerCase();
        const formattedFilingDate = formatFilingDate(getRawFilingDate(d)).toLowerCase();
        return (d.name || '').toLowerCase().includes(term) ||
            (d.matterId || '').toString().toLowerCase().includes(term) ||
            matterDisplay.includes(term) ||
            (d.category || '').toLowerCase().includes(term) ||
            normalized.toLowerCase().includes(term) ||
            (d.documentNumber || '').toLowerCase().includes(term) ||
            rawFilingDate.includes(term) ||
            formattedFilingDate.includes(term);
    });

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-10">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <h1 className="font-serif text-3xl font-semibold text-[var(--foreground)]">Documents</h1>
                        {isLawyer && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/30">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                Assigned Cases Vault ({docsList.length})
                            </span>
                        )}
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
                                                {m.matterNumber ? `[${m.matterNumber}] ` : ''}{m.title}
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
                                    {DOCUMENT_CATEGORIES.map(cat => (
                                        <option key={cat} value={cat}>{cat === 'Court Processes' ? '⚖️ Court Processes' : '📎 Exhibits'}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                                    Filing Date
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

            {/* Search and Category Filter Bar */}
            <div className="flex flex-col md:flex-row gap-4 mb-6 items-stretch md:items-center justify-between">
                <div className="flex-1 relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] opacity-70">🔍</span>
                    <input
                        type="text"
                        placeholder="Search documents by title, case ID, category, or document number..."
                        className="w-full bg-[var(--card)] border border-[var(--border)] rounded-md pl-10 pr-4 py-2 text-sm outline-none focus:border-[var(--primary)] transition-colors"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="flex items-center gap-1.5 p-1 bg-[var(--card)] border border-[var(--border)] rounded-lg shrink-0">
                    <button
                        onClick={() => setCategoryFilter('all')}
                        className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${categoryFilter === 'all' ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}
                    >
                        All ({docsList.length})
                    </button>
                    <button
                        onClick={() => setCategoryFilter('Court Processes')}
                        className={`px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 ${categoryFilter === 'Court Processes' ? 'bg-blue-600 text-white shadow-sm' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}
                    >
                        <span>⚖️</span> Court Processes ({docsList.filter(d => getNormalizedCategory(d.category) === 'Court Processes').length})
                    </button>
                    <button
                        onClick={() => setCategoryFilter('Exhibits')}
                        className={`px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 ${categoryFilter === 'Exhibits' ? 'bg-amber-600 text-white shadow-sm' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}
                    >
                        <span>📎</span> Exhibits ({docsList.filter(d => getNormalizedCategory(d.category) === 'Exhibits').length})
                    </button>
                </div>
            </div>

            {/* Preview Modal */}
            {previewUrl && (
                <div className="fixed inset-0 bg-black/80 z-50 flex flex-col p-4 items-center justify-center backdrop-blur-md">
                    <div className="w-full max-w-5xl h-[85vh] bg-[var(--card)] rounded-lg shadow-2xl overflow-hidden flex flex-col border border-[var(--border)]">
                        <div className="flex items-center justify-between p-4 border-b border-[var(--border)] bg-[var(--muted)]/50">
                            <h2 className="font-semibold text-[var(--foreground)] pr-4 truncate font-serif text-lg">Preview: {previewName}</h2>
                            <button
                                onClick={() => { setPreviewUrl(null); setPreviewName(""); }}
                                className="px-4 py-1.5 bg-[var(--primary)] text-white text-sm rounded hover:brightness-110 shadow-sm transition-colors"
                            >
                                Close
                            </button>
                        </div>
                        <div className="flex-1 overflow-hidden relative">
                            {previewUrl.toLowerCase().endsWith('.pdf') ? (
                                <PdfViewer fileUrl={previewUrl} />
                            ) : previewUrl.toLowerCase().endsWith('.docx') ? (
                                <DocxViewer fileUrl={previewUrl} />
                            ) : (
                                <div className="p-10 text-center text-[var(--muted-foreground)] font-medium h-full flex flex-col items-center justify-center">
                                    <span className="text-4xl mb-4">📄</span>
                                    Preview not available in this embedded mode.
                                    <div className="mt-4">
                                        <a href={previewUrl} target="_blank" rel="noreferrer" download className="text-[var(--primary)] underline text-sm font-normal">
                                            Download File
                                        </a>
                                    </div>
                                </div>
                            )}
                        </div>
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
                                        <td colSpan={5} className="p-10 text-center text-sm text-[var(--muted-foreground)]">
                                            No documents match your current search or category filter.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredDocs.map((d: any) => {
                                        const normalizedCategory = getNormalizedCategory(d.category);
                                        const isCourtProcess = normalizedCategory === 'Court Processes';
                                        const matterDisplay = getMatterDisplayName(d.matterId);
                                        const rawFilingDate = getRawFilingDate(d);
                                        const formattedDate = formatFilingDate(rawFilingDate);

                                        return (
                                            <tr
                                                key={d._id || d.id}
                                                className="hover:bg-[var(--muted)]/30 transition-colors group"
                                            >
                                                <td className="py-3.5 px-4 max-w-[280px]">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <span
                                                            className={`w-9 h-9 rounded-lg flex items-center justify-center text-base shrink-0 border ${isCourtProcess
                                                                ? 'bg-blue-500/10 border-blue-500/20'
                                                                : 'bg-amber-500/10 border-amber-500/20'
                                                                }`}
                                                        >
                                                            {isCourtProcess ? '⚖️' : '📎'}
                                                        </span>
                                                        <div className="min-w-0">
                                                            <div className="font-medium text-[var(--foreground)] truncate" title={d.name}>
                                                                {d.name}
                                                            </div>
                                                            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted-foreground)] mt-0.5 truncate">
                                                                V.{d.currentVersion || 1} • {d.documentNumber || 'REF-DOC'}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="py-3.5 px-4 max-w-[260px]">
                                                    <div className="font-medium text-xs text-[var(--foreground)] truncate" title={matterDisplay}>
                                                        {matterDisplay}
                                                    </div>
                                                    <div className="text-[11px] font-mono text-[var(--muted-foreground)] mt-0.5 truncate">
                                                        {d.matterId || "Unlinked"}
                                                    </div>
                                                </td>

                                                <td className="py-3.5 px-4 whitespace-nowrap">
                                                    <span
                                                        className={`text-xs px-2.5 py-1 rounded-full font-medium border inline-flex items-center gap-1.5 ${isCourtProcess
                                                            ? 'bg-blue-500/10 text-blue-600 border-blue-500/30'
                                                            : 'bg-amber-500/10 text-amber-600 border-amber-500/30'
                                                            }`}
                                                    >
                                                        <span>{isCourtProcess ? '⚖️' : '📎'}</span>
                                                        {normalizedCategory}
                                                    </span>
                                                </td>

                                                <td className="py-3.5 px-4 whitespace-nowrap">
                                                    <span className={`font-mono text-xs ${rawFilingDate ? 'text-[var(--foreground)]' : 'text-[var(--muted-foreground)]'}`}>
                                                        {formattedDate}
                                                    </span>
                                                </td>

                                                <td className="py-3.5 px-4 whitespace-nowrap text-right">
                                                    {d.fileUrl ? (
                                                        <button
                                                            onClick={() => { setPreviewUrl(d.fileUrl); setPreviewName(d.name || d.documentNumber); }}
                                                            className="px-3.5 py-1.5 bg-[var(--primary)] text-white text-xs rounded-md font-medium shadow-sm hover:brightness-110 transition-all cursor-pointer"
                                                        >
                                                            Preview
                                                        </button>
                                                    ) : (
                                                        <span className="inline-block px-3 py-1.5 bg-[var(--muted)] text-[var(--muted-foreground)] rounded-md font-medium text-xs border border-[var(--border)]">
                                                            No File
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
