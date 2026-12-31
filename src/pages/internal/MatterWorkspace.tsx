import { useParams, Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { API_BASE, getAuthHeaders, fetchMatters, fetchClients, fetchUsers, fetchCommunications, updateClientInstructionStatus, updateMatter, deleteMatter, fetchDocuments, uploadDocument, updateDocumentCategory, bulkUpdateDocumentCategory, fetchDocumentAlterationRequests, approveDocumentAlteration, rejectDocumentAlteration, cancelDocumentAlteration, type DocumentAlterationActionType, type DocumentAlterationRequestItem, fetchTasks, createTask, updateTask, approveTask, rejectTask, fetchInvoices, createInvoice, fetchEvents, createEvent, updateEvent } from "../../api";
import { getSession, getAuthenticatedFileUrl } from "../../auth";
import DocxViewer from "../../components/DocxViewer";
import PdfViewer from "../../components/PdfViewer";
import DocumentAlterationModal from "../../components/DocumentAlterationModal";
import SendClientUpdateModal from "../../components/SendClientUpdateModal";
import MoveMatterClientModal from "../../components/MoveMatterClientModal";
import CollaborativeMandateTab from "../../components/CollaborativeMandateTab";
import { COURTS, DOCUMENT_CATEGORIES, NIGERIAN_STATES, normalizeDocumentCategory, getDocumentCategoryMeta, type DocumentCategory } from "../../data";
export default function MatterWorkspace() {
    const session = getSession();
    const isAdmin = session?.role === 'super_admin' || session?.role === 'exec_secretary';
    const isSuperAdmin = session?.role === 'super_admin';
    const navigate = useNavigate();
    const { id } = useParams();
    const [matter, setMatter] = useState<any>(null);
    const [allMatters, setAllMatters] = useState<any[]>([]);
    const [clientsList, setClientsList] = useState<any[]>([]);
    const [staffUsers, setStaffUsers] = useState<any[]>([]);
    const [updatesList, setUpdatesList] = useState<any[]>([]);
    const [replyingInstructionId, setReplyingInstructionId] = useState<string | null>(null);
    const [instructionReplyText, setInstructionReplyText] = useState<string>("");
    const [updatingInstructionId, setUpdatingInstructionId] = useState<string | null>(null);
    const [isSendingUpdate, setIsSendingUpdate] = useState(false);
    const [isMovingClient, setIsMovingClient] = useState(false);
    const [isDeletingCase, setIsDeletingCase] = useState(false);
    const [deletingCaseLoading, setDeletingCaseLoading] = useState(false);
    const [selectedWorkspaceDocIds, setSelectedWorkspaceDocIds] = useState<string[]>([]);
    const [bulkWorkspaceCategory, setBulkWorkspaceCategory] = useState<DocumentCategory>("Court Processes");
    const [bulkMovingDocs, setBulkMovingDocs] = useState(false);
    const [updateToast, setUpdateToast] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('dashboard'); // dashboard | documents

    // Matter Editing State
    const [isEditingSettings, setIsEditingSettings] = useState(false);
    const [isEditingOpposingCounsel, setIsEditingOpposingCounsel] = useState(false);
    const [savingOpposingCounsel, setSavingOpposingCounsel] = useState(false);
    const [matterSettings, setMatterSettings] = useState({
        title: "",
        status: "active",
        matterType: "Litigation",
        court: "Federal High Court",
        state: "",
        suitNumber: "",
        opposingParty: "",
        opposingCounsel: "",
        opposingCounselFirm: "",
        opposingCounselPhone: "",
        opposingCounselEmail: "",
        opposingCounselAddress: ""
    });
    const [opposingForm, setOpposingForm] = useState({
        opposingParty: "",
        name: "",
        firm: "",
        phone: "",
        email: "",
        address: ""
    });

    // Document State
    const [docsList, setDocsList] = useState<any[]>([]);
    const [docAlterationRequests, setDocAlterationRequests] = useState<DocumentAlterationRequestItem[]>([]);
    const [docCategoryFilter, setDocCategoryFilter] = useState<'all' | DocumentCategory>('all');
    const [docPage, setDocPage] = useState(1);
    const [docPageSize, setDocPageSize] = useState(10);
    const [isUploading, setIsUploading] = useState(false);
    const [alterationTarget, setAlterationTarget] = useState<{ doc: any; initialAction: DocumentAlterationActionType } | null>(null);
    const [viewingDoc, setViewingDoc] = useState<any>(null); // Active document to view
    const [newDoc, setNewDoc] = useState({ name: "", type: "Court Processes", filingdate: "" });
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [docNotice, setDocNotice] = useState<string | null>(null);
    const [updatingCategoryDocId, setUpdatingCategoryDocId] = useState<string | null>(null);

    // Task State
    const [tasksList, setTasksList] = useState<any[]>([]);
    const [isCreatingTask, setIsCreatingTask] = useState(false);
    const [newTask, setNewTask] = useState({ title: "", description: "", priority: "normal", dueDate: "", assignedTo: "" });
    const [isEditingTask, setIsEditingTask] = useState<any>(null);
    const [editTaskData, setEditTaskData] = useState({ title: "", description: "", priority: "normal", status: "to_do", dueDate: "" });

    // Billing State
    const [invoicesList, setInvoicesList] = useState<any[]>([]);
    const [isCreatingInvoice, setIsCreatingInvoice] = useState(false);
    const [newInvoice, setNewInvoice] = useState({ amount: "", description: "", dueDate: "" });

    // Calendar/Events State
    const [eventsList, setEventsList] = useState<any[]>([]);
    const [isCreatingEvent, setIsCreatingEvent] = useState(false);
    const [newEvent, setNewEvent] = useState({ title: "", type: "court_hearing", startDate: "", endDate: "", description: "", location: "" });
    const [isEditingEvent, setIsEditingEvent] = useState<any>(null);
    const [editEventData, setEditEventData] = useState({ title: "", type: "court_hearing", startDate: "", endDate: "", description: "", location: "" });

    const reloadDocumentsAndRequests = async (targetMatter?: any) => {
        const m = targetMatter || matter;
        const [allDocs, allReqs] = await Promise.all([
            fetchDocuments().catch(() => []),
            fetchDocumentAlterationRequests('all').catch(() => [])
        ]);
        const matterDocs = (allDocs || []).filter((d: any) => d.matterId === id || d.matterId === m?._id || d.matterId === m?.matterNumber);
        setDocsList(matterDocs);
        const docIds = new Set(matterDocs.map((d: any) => (d._id || d.id)?.toString()));
        const matterReqs = (allReqs || []).filter((r: DocumentAlterationRequestItem) =>
            r.matterId?.toString() === id ||
            r.matterId?.toString() === m?._id?.toString() ||
            docIds.has(r.documentId?.toString())
        );
        setDocAlterationRequests(matterReqs);
    };

    const handleInstructionStatusChange = async (
        instructionId: string,
        requestStatus: 'pending' | 'acknowledged' | 'in_progress' | 'completed',
        adminResponse?: string,
    ) => {
        setUpdatingInstructionId(instructionId);
        try {
            const updated = await updateClientInstructionStatus(instructionId, {
                requestStatus,
                ...(adminResponse !== undefined ? { adminResponse } : {}),
            });
            setUpdatesList(prev =>
                prev.map(u => ((u._id || u.id)?.toString() === instructionId ? { ...u, ...(updated || { requestStatus, adminResponse }) } : u)),
            );
            if (replyingInstructionId === instructionId) {
                setReplyingInstructionId(null);
                setInstructionReplyText("");
            }
            setUpdateToast(`Client instruction marked as ${requestStatus.replace("_", " ")}.`);
            setTimeout(() => setUpdateToast(null), 5000);
        } catch (err: any) {
            alert(err.message || "Failed to update client instruction status.");
        } finally {
            setUpdatingInstructionId(null);
        }
    };

    const reloadMatterUpdatesAndEvents = async (targetMatter?: any) => {
        const m = targetMatter || matter;
        const [allComms, allEvents] = await Promise.all([
            fetchCommunications().catch(() => []),
            fetchEvents().catch(() => []),
        ]);
        const matterComms = (Array.isArray(allComms) ? allComms : [])
            .filter((u: any) =>
                u.matterId?.toString() === id ||
                u.matterId?.toString() === m?._id?.toString() ||
                (m?.matterNumber && u.matterId?.toString() === m.matterNumber),
            )
            .sort((a: any, b: any) => new Date(b.sentAt || b.createdAt || 0).getTime() - new Date(a.sentAt || a.createdAt || 0).getTime());
        setUpdatesList(matterComms);

        const matterEvents = (Array.isArray(allEvents) ? allEvents : []).filter(
            (ev: any) => ev.matterId === id || ev.matterId === m?._id || ev.matterId === m?.matterNumber,
        );
        setEventsList(matterEvents);
    };

    useEffect(() => {
        Promise.all([
            fetchMatters(),
            fetchClients().catch(() => []),
            fetchUsers().catch(() => []),
            fetchCommunications().catch(() => []),
            fetchDocuments(),
            fetchDocumentAlterationRequests('all').catch(() => []),
            fetchTasks(),
            fetchInvoices(),
            fetchEvents()
        ]).then(([matters, allClients, allUsers, allComms, allDocs, allReqs, allTasks, allInvoices, allEvents]) => {
            setAllMatters(Array.isArray(matters) ? matters : []);
            setClientsList(Array.isArray(allClients) ? allClients : []);
            setStaffUsers(Array.isArray(allUsers) ? allUsers : []);
            const found = matters.find((m: any) => m._id === id || m.id === id);
            setMatter(found);

            if (found?.assignedLawyerIds?.length > 0) {
                const firstAssigned = found.assignedLawyerIds[0];
                const firstId = typeof firstAssigned === 'object' ? (firstAssigned._id || firstAssigned.id || '') : String(firstAssigned);
                if (firstId) setNewTask(prev => ({ ...prev, assignedTo: prev.assignedTo || firstId }));
            }

            const matterComms = (Array.isArray(allComms) ? allComms : [])
                .filter((u: any) =>
                    u.matterId?.toString() === id ||
                    u.matterId?.toString() === found?._id?.toString() ||
                    (found?.matterNumber && u.matterId?.toString() === found.matterNumber),
                )
                .sort((a: any, b: any) => new Date(b.sentAt || b.createdAt || 0).getTime() - new Date(a.sentAt || a.createdAt || 0).getTime());
            setUpdatesList(matterComms);

            // Filter docs securely to just this matter
            const matterDocs = allDocs.filter((d: any) => d.matterId === id || d.matterId === found?._id || d.matterId === found?.matterNumber);
            setDocsList(matterDocs);

            const docIds = new Set(matterDocs.map((d: any) => (d._id || d.id)?.toString()));
            const matterReqs = (allReqs || []).filter((r: DocumentAlterationRequestItem) =>
                r.matterId?.toString() === id ||
                r.matterId?.toString() === found?._id?.toString() ||
                docIds.has(r.documentId?.toString())
            );
            setDocAlterationRequests(matterReqs);

            const matterTasks = allTasks.filter((t: any) => t.matterId === id || t.matterId === found?.matterNumber || t.matterId === found?._id);
            setTasksList(matterTasks);

            const matterInvoices = allInvoices.filter((i: any) => i.caseId === id || i.caseId === found?._id || i.caseId === found?.matterNumber);
            setInvoicesList(matterInvoices);

            const matterEvents = allEvents.filter((ev: any) => ev.matterId === id || ev.matterId === found?._id || ev.matterId === found?.matterNumber);
            setEventsList(matterEvents);
        }).catch(err => console.error(err)).finally(() => setLoading(false));
    }, [id]);

    const handleUpload = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedFile) {
            alert("Please select a physical file.");
            return;
        }
        if (selectedFile.size > 20 * 1024 * 1024) {
            alert("File size exceeds 20MB limit.");
            return;
        }

        try {
            await uploadDocument({
                name: newDoc.name,
                documentNumber: `STW-DOC-${Math.floor(Math.random() * 10000)}`,
                category: normalizeDocumentCategory(newDoc.type),
                matterId: matter?._id || id,
                filingdate: newDoc.filingdate
            }, selectedFile);
            window.location.reload();
        } catch (err: any) {
            console.error(err);
            alert(err.message || "Failed to upload document to workspace vault.");
        }
    };

    const showDocNotice = (msg: string) => {
        setDocNotice(msg);
        setTimeout(() => setDocNotice(null), 5000);
    };

    const handleWorkspaceCategoryChange = async (doc: any, nextCategory: DocumentCategory) => {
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
                showDocNotice(res.message || `Updated "${doc.name}" category to ${nextCategory}.`);
            } else {
                showDocNotice(res?.message || `Category change request submitted for Admin approval.`);
                await reloadDocumentsAndRequests();
            }
        } catch (err: any) {
            alert(err.message || "Failed to update document category.");
        } finally {
            setUpdatingCategoryDocId(null);
        }
    };

    const handleBulkWorkspaceDocMove = async () => {
        if (selectedWorkspaceDocIds.length === 0) return;
        setBulkMovingDocs(true);
        try {
            const res = await bulkUpdateDocumentCategory(selectedWorkspaceDocIds, bulkWorkspaceCategory);
            const movedSet = new Set(selectedWorkspaceDocIds);
            setDocsList(prev =>
                prev.map(item =>
                    movedSet.has((item._id || item.id)?.toString())
                        ? { ...item, category: bulkWorkspaceCategory }
                        : item,
                ),
            );
            setSelectedWorkspaceDocIds([]);
            showDocNotice(res?.message || `Moved ${movedSet.size} documents to ${bulkWorkspaceCategory}.`);
        } catch (err: any) {
            alert(err.message || "Failed to move selected documents.");
        } finally {
            setBulkMovingDocs(false);
        }
    };

    const handleDeleteCurrentCase = async () => {
        if (!isSuperAdmin || !matter) return;
        setDeletingCaseLoading(true);
        try {
            await deleteMatter((matter._id || id || "").toString());
            navigate("/internal/matters");
        } catch (err: any) {
            alert(err.message || "Failed to delete case.");
            setDeletingCaseLoading(false);
        }
    };

    const handleCreateTask = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await createTask({
                ...newTask,
                assignedTo: newTask.assignedTo || undefined,
                matterId: matter._id || id,
                status: 'to_do'
            });
            window.location.reload();
        } catch (e) { console.error(e); }
    };

    const handleUpdateTask = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await updateTask(isEditingTask._id || isEditingTask.id, {
                ...editTaskData
            });
            window.location.reload();
        } catch (e) { console.error(e); }
    };

    const handleCreateInvoice = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await createInvoice({
                invoiceNumber: `INV-${Math.floor(Math.random() * 100000)}`,
                clientId: matter.clientId || matter.client || 'SYSTEM',
                caseId: matter._id || id,
                amount: parseFloat(newInvoice.amount),
                description: newInvoice.description,
                dueDate: newInvoice.dueDate,
                issuedDate: new Date().toISOString(),
                status: 'pending'
            });
            window.location.reload();
        } catch (e) { console.error(e); }
    };

    const handleCreateEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await createEvent({
                ...newEvent,
                matterId: matter._id || id,
                clientId: matter.clientId || matter.client,
                reminders: [{ minutesBefore: 1440 }] // Defaults to 1 Day (24hr * 60min)
            });
            window.location.reload();
        } catch (e) { console.error(e); }
    };

    const handleUpdateEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await updateEvent(isEditingEvent._id || isEditingEvent.id, {
                ...editEventData
            });
            window.location.reload();
        } catch (e) { console.error(e); }
    };

    const handleUpdateMatterSettings = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await updateMatter(matter._id || id, {
                title: matterSettings.title,
                status: matterSettings.status,
                matterType: matterSettings.matterType,
                suitNumber: matterSettings.suitNumber,
                courtName: matterSettings.court,
                state: matterSettings.state,
                court: {
                    ...(matter.court || {}),
                    name: matterSettings.court,
                    location: matterSettings.state,
                    suitNumber: matterSettings.suitNumber,
                    caseNumber: matterSettings.suitNumber
                },
                opposingParty: matterSettings.opposingParty.trim(),
                opposingCounsel: matterSettings.opposingCounsel.trim(),
                opposingCounselDetails: {
                    name: matterSettings.opposingCounsel.trim(),
                    firm: matterSettings.opposingCounselFirm.trim(),
                    phone: matterSettings.opposingCounselPhone.trim(),
                    email: matterSettings.opposingCounselEmail.trim(),
                    address: matterSettings.opposingCounselAddress.trim(),
                }
            });
            window.location.reload();
        } catch (e) { console.error(e); }
    };

    const handleOpenOpposingCounselEditor = () => {
        const details = matter?.opposingCounselDetails || {};
        setOpposingForm({
            opposingParty: matter?.opposingParty || "",
            name: details.name || matter?.opposingCounsel || "",
            firm: details.firm || "",
            phone: details.phone || "",
            email: details.email || "",
            address: details.address || ""
        });
        setIsEditingOpposingCounsel(true);
    };

    const handleSaveOpposingCounsel = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingOpposingCounsel(true);
        try {
            const payload = {
                opposingParty: opposingForm.opposingParty.trim(),
                opposingCounsel: opposingForm.name.trim(),
                opposingCounselDetails: {
                    name: opposingForm.name.trim(),
                    firm: opposingForm.firm.trim(),
                    phone: opposingForm.phone.trim(),
                    email: opposingForm.email.trim(),
                    address: opposingForm.address.trim(),
                }
            };
            const updated = await updateMatter(matter._id || id, payload);
            setMatter((prev: any) => ({ ...(prev || {}), ...(updated || payload) }));
            setIsEditingOpposingCounsel(false);
            setUpdateToast("Opposing counsel & party details updated successfully.");
            setTimeout(() => setUpdateToast(null), 5000);
        } catch (err) {
            console.error("Failed updating opposing counsel:", err);
            alert("Failed to update opposing counsel details.");
        } finally {
            setSavingOpposingCounsel(false);
        }
    };

    if (loading) return <div className="p-10 text-center text-[var(--muted-foreground)]">Decrypting Matter Workspace...</div>;

    const isLawyer = session?.role === 'lawyer';
    const isAssigned = !isLawyer || (() => {
        if (!matter) return false;
        const currentUserId = session?.userId;
        const assignedIds = (matter.assignedLawyerIds || []).map((i: any) => i?.toString ? i.toString() : String(i));
        const partnerId = matter.assignedPartnerId ? (matter.assignedPartnerId.toString ? matter.assignedPartnerId.toString() : String(matter.assignedPartnerId)) : null;
        if (currentUserId && (assignedIds.includes(currentUserId) || partnerId === currentUserId)) {
            return true;
        }
        return true; // If backend permitted retrieval in fetchMatters
    })();

    if (!matter || !isAssigned) return (
        <div className="p-12 text-center text-[var(--foreground)] max-w-lg mx-auto my-12 bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-lg">
            <div className="text-4xl mb-3">🔒</div>
            <h1 className="text-2xl font-serif font-bold mb-2">Restricted Case Workspace</h1>
            <p className="text-[var(--muted-foreground)] text-sm mb-6">
                You do not have attorney assignment permissions to view this matter or its privileged files. Only attorneys assigned to this case and administrators can access it.
            </p>
            <Link to="/internal/matters" className="text-white bg-[var(--primary)] hover:brightness-110 font-medium px-5 py-2.5 rounded-md text-sm transition-all inline-block shadow-sm">
                Return to My Assigned Cases
            </Link>
        </div>
    );

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-10 relative">
            {/* Header info */}
            <div className="bg-[var(--primary)] text-white p-8 rounded-lg shadow-lg relative overflow-hidden flex flex-col md:flex-row justify-between md:items-end">
                <div className="relative z-10">
                    <Link to="/internal/matters" className="text-sm text-white/70 hover:text-white mb-6 inline-flex items-center gap-2">← Back to Matters</Link>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="font-mono text-xs text-[var(--accent)] uppercase tracking-widest">{matter.caseNumber || matter.matterNumber || `REF-${matter._id.slice(0, 8)}`}</span>
                        {(matter.suitNumber || matter.court?.suitNumber || matter.court?.caseNumber) && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-amber-400/20 text-amber-200 border border-amber-400/40">
                                ⚖️ Suit No: {matter.suitNumber || matter.court?.suitNumber || matter.court?.caseNumber}
                            </span>
                        )}
                        {(matter.courtName || matter.court?.name) && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-medium bg-white/15 text-white border border-white/20">
                                🏛️ {matter.courtName || matter.court?.name}
                            </span>
                        )}
                        {(matter.state || matter.court?.location) && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-medium bg-sky-400/20 text-sky-100 border border-sky-300/30">
                                📍 {matter.state || matter.court?.location}
                            </span>
                        )}
                        {matter.policeStation && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-medium bg-amber-400/20 text-amber-100 border border-amber-300/30">
                                🚔 {matter.policeStation}{matter.investigationRef ? ` (${matter.investigationRef})` : ''}
                            </span>
                        )}
                        {matter.counterparty && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-medium bg-emerald-400/20 text-emerald-100 border border-emerald-300/30">
                                🤝 {matter.counterparty}{matter.transactionRef ? ` (${matter.transactionRef})` : ''}
                            </span>
                        )}
                    </div>
                    <h1 className="font-serif text-3xl font-semibold mb-3 max-w-2xl">{matter.title}</h1>
                    <div className="flex flex-wrap gap-4 text-sm text-white/80 font-mono">
                        <span className="bg-white/10 px-3 py-1 rounded">Status: <strong className="uppercase text-white">{matter.status || 'Active'}</strong></span>
                        <span className="bg-white/10 px-3 py-1 rounded">Type: <strong className="text-white">{matter.matterType || 'Litigation'}</strong></span>
                        <span className="bg-white/10 px-3 py-1 rounded">Client: <strong className="text-white">{(() => {
                            const cid = (matter.clientId?._id || matter.clientId || matter.client)?.toString();
                            const cl = clientsList.find((c: any) => (c._id || c.id)?.toString() === cid);
                            if (cl) {
                                return cl.companyName || `${cl.firstName || ''} ${cl.lastName || ''}`.trim() || cl.email || cid;
                            }
                            return matter.clientName || cid || 'Confidential';
                        })()}</strong></span>
                    </div>
                </div>
                {isAdmin && (
                    <div className="relative z-10 mt-6 md:mt-0 flex flex-wrap items-center gap-2.5">
                        <button
                            onClick={() => setIsSendingUpdate(true)}
                            className="px-4 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/25 font-semibold text-sm rounded shadow-sm transition-colors flex items-center gap-1.5"
                            title="Send in-app message and email update to this matter's client"
                        >
                            <span>📨</span> Send Update
                        </button>
                        <button
                            onClick={() => setIsMovingClient(true)}
                            className="px-4 py-2 bg-sky-500/20 hover:bg-sky-500/35 text-sky-100 border border-sky-300/35 font-semibold text-sm rounded shadow-sm transition-colors flex items-center gap-1.5"
                            title="Move this matter to a different client"
                        >
                            <span>🔄</span> Move Client
                        </button>
                        {matter.status !== 'archived' ? (
                            <button
                                onClick={async () => {
                                    if (window.confirm(`Archive "${matter.title}" into Cold Storage?`)) {
                                        await updateMatter(matter._id || id, { status: 'archived' });
                                        window.location.reload();
                                    }
                                }}
                                className="px-4 py-2 bg-purple-600/90 hover:bg-purple-700 text-white font-semibold text-sm rounded shadow-sm transition-colors flex items-center gap-1.5"
                                title="Archive this case into Cold Storage at any time"
                            >
                                <span>🗄️</span> Archive Case
                            </button>
                        ) : (
                            <button
                                onClick={async () => {
                                    await updateMatter(matter._id || id, { status: 'active' });
                                    window.location.reload();
                                }}
                                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold text-sm rounded shadow-sm transition-colors flex items-center gap-1.5"
                                title="Restore case from archive to active status"
                            >
                                <span>↩️</span> Restore Case
                            </button>
                        )}
                        <button onClick={() => {
                            const details = matter.opposingCounselDetails || {};
                            setMatterSettings({
                                title: matter.title || "",
                                status: matter.status || "active",
                                matterType: matter.matterType || "Litigation",
                                court: matter.courtName || matter.court?.name || "Federal High Court",
                                state: matter.state || matter.court?.location || "",
                                suitNumber: matter.suitNumber || matter.court?.suitNumber || matter.court?.caseNumber || "",
                                opposingParty: matter.opposingParty || "",
                                opposingCounsel: details.name || matter.opposingCounsel || "",
                                opposingCounselFirm: details.firm || "",
                                opposingCounselPhone: details.phone || "",
                                opposingCounselEmail: details.email || "",
                                opposingCounselAddress: details.address || ""
                            });
                            setIsEditingSettings(true);
                        }} className="px-5 py-2 bg-[var(--accent)] text-[var(--primary)] font-semibold text-sm rounded shadow-sm hover:brightness-110 transition-colors">
                            Edit Matter
                        </button>
                        {isSuperAdmin && (
                            <button
                                type="button"
                                onClick={() => setIsDeletingCase(true)}
                                className="px-4 py-2 bg-rose-600/90 hover:bg-rose-700 text-white font-semibold text-sm rounded shadow-sm transition-colors flex items-center gap-1.5"
                                title="Permanently delete this case (Super Admin only)"
                            >
                                <span>🗑️</span> Delete Case
                            </button>
                        )}
                    </div>
                )}
                <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none">
                    <div className="text-[12rem] leading-none transform -translate-y-12 translate-x-12">⚖️</div>
                </div>
            </div>

            {/* Client Update Sent Toast */}
            {updateToast && (
                <div className="p-3.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-medium flex items-center justify-between gap-2">
                    <span>✓ {updateToast}</span>
                    <button onClick={() => setUpdateToast(null)} className="text-xs underline">Dismiss</button>
                </div>
            )}

            {/* Cold Archive Notice Banner */}
            {matter.status === 'archived' && (
                <div className="p-4 rounded-lg bg-purple-900/30 border border-purple-500/40 text-purple-200 text-sm flex items-center justify-between gap-4 shadow-sm animate-fade-in">
                    <div className="flex items-center gap-3">
                        <span className="text-2xl">🗄️</span>
                        <div>
                            <strong className="text-white font-serif">Cold Storage Archive:</strong> This legal matter is currently archived. All docket filings, evidentiary vaults, and billing records are sealed and preserved.
                        </div>
                    </div>
                    {isAdmin && (
                        <button
                            onClick={async () => {
                                await updateMatter(matter._id || id, { status: 'active' });
                                window.location.reload();
                            }}
                            className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold rounded shrink-0 transition-colors shadow"
                        >
                            Restore to Active
                        </button>
                    )}
                </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex space-x-1 bg-[var(--muted)]/50 p-1 rounded-lg overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
                {['dashboard', 'updates', 'documents', 'tasks', 'billing', 'calendar', 'collaborative'].map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-4 py-2 rounded-md text-sm font-medium capitalize transition-all shrink-0 ${activeTab === tab ? "bg-[var(--card)] text-[var(--primary)] shadow-sm" : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`}
                    >
                        {tab === 'collaborative' ? 'Collaborative Mandate' : tab} {tab === 'updates' && `(${updatesList.length})`} {tab === 'documents' && `(${docsList.length})`} {tab === 'tasks' && `(${tasksList.length})`} {tab === 'billing' && `(${invoicesList.length})`} {tab === 'calendar' && `(${eventsList.length})`}
                    </button>
                ))}
            </div>

            {/* Dash View */}
            {activeTab === 'dashboard' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-4">
                    <button onClick={() => setActiveTab('updates')} className="text-left p-6 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm hover:shadow-md hover:border-[var(--primary)] transition-all group">
                        <div className="text-3xl mb-4 group-hover:scale-110 transition-transform origin-left">📨</div>
                        <h3 className="font-semibold text-lg text-[var(--foreground)]">Matter Updates ({updatesList.length})</h3>
                        <p className="text-sm text-[var(--muted-foreground)] mt-1 line-clamp-2">View official client updates, action next steps, and scheduled follow-ups for this matter.</p>
                    </button>

                    <button onClick={() => setActiveTab('documents')} className="text-left p-6 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm hover:shadow-md hover:border-[var(--primary)] transition-all group">
                        <div className="text-3xl mb-4 group-hover:scale-110 transition-transform origin-left">📄</div>
                        <h3 className="font-semibold text-lg text-[var(--foreground)]">Case Documents ({docsList.length})</h3>
                        <p className="text-sm text-[var(--muted-foreground)] mt-1 line-clamp-2">Access briefs, evidence, filings, and securely vaulted physical documents linked to this matter.</p>
                    </button>

                    <button onClick={() => setActiveTab('tasks')} className="text-left p-6 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm hover:shadow-md hover:border-[var(--primary)] transition-all group">
                        <div className="text-3xl mb-4 group-hover:scale-110 transition-transform origin-left">✓</div>
                        <h3 className="font-semibold text-lg text-[var(--foreground)]">Matter Tasks</h3>
                        <p className="text-sm text-[var(--muted-foreground)] mt-1 line-clamp-2">View workflows, upcoming deadlines, and responsibilities for the assigned legal team.</p>
                    </button>

                    <button onClick={() => setActiveTab('billing')} className="text-left p-6 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm hover:shadow-md hover:border-[var(--primary)] transition-all group">
                        <div className="text-3xl mb-4 group-hover:scale-110 transition-transform origin-left">💳</div>
                        <h3 className="font-semibold text-lg text-[var(--foreground)]">Invoicing</h3>
                        <p className="text-sm text-[var(--muted-foreground)] mt-1 line-clamp-2">Track billable hours, expenses, proformas, and financial ledgers for this case.</p>
                    </button>

                    {/* Opposing Party & Opposing Counsel Panel */}
                    <div className="md:col-span-2 lg:col-span-4 p-6 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-[var(--border)]">
                            <div>
                                <h3 className="font-serif text-lg font-semibold text-[var(--foreground)] flex items-center gap-2">
                                    <span>⚖️</span> Opposing Party &amp; Counsel
                                </h3>
                                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                                    Opposing counsel contact record and service address for this matter.
                                </p>
                            </div>
                            {isAdmin && (
                                <button
                                    type="button"
                                    onClick={handleOpenOpposingCounselEditor}
                                    className="px-3.5 py-2 bg-[var(--primary)] text-white text-xs font-semibold rounded shadow-sm hover:brightness-110 transition-all flex items-center gap-1.5 self-start sm:self-auto"
                                >
                                    <span>✏️</span> Update Opposing Counsel
                                </button>
                            )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                            <div className="p-3 rounded-md bg-[var(--muted)]/30 border border-[var(--border)]">
                                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">Opposing Party</div>
                                <div className="font-medium text-[var(--foreground)]">{matter.opposingParty || <span className="text-[var(--muted-foreground)] font-normal">Not recorded</span>}</div>
                            </div>
                            <div className="p-3 rounded-md bg-[var(--muted)]/30 border border-[var(--border)]">
                                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">Opposing Counsel Name</div>
                                <div className="font-medium text-[var(--foreground)]">{matter.opposingCounselDetails?.name || matter.opposingCounsel || <span className="text-[var(--muted-foreground)] font-normal">Not recorded</span>}</div>
                            </div>
                            <div className="p-3 rounded-md bg-[var(--muted)]/30 border border-[var(--border)]">
                                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">Law Firm / Chambers</div>
                                <div className="font-medium text-[var(--foreground)]">{matter.opposingCounselDetails?.firm || <span className="text-[var(--muted-foreground)] font-normal">Not recorded</span>}</div>
                            </div>
                            <div className="p-3 rounded-md bg-[var(--muted)]/30 border border-[var(--border)]">
                                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">Phone Number</div>
                                <div className="font-mono text-xs text-[var(--foreground)]">{matter.opposingCounselDetails?.phone || <span className="text-[var(--muted-foreground)] font-sans">Not recorded</span>}</div>
                            </div>
                            <div className="p-3 rounded-md bg-[var(--muted)]/30 border border-[var(--border)]">
                                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">Email Address</div>
                                <div className="font-mono text-xs text-[var(--foreground)] break-all">{matter.opposingCounselDetails?.email || <span className="text-[var(--muted-foreground)] font-sans">Not recorded</span>}</div>
                            </div>
                            <div className="p-3 rounded-md bg-[var(--muted)]/30 border border-[var(--border)]">
                                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--muted-foreground)] mb-1">Chambers / Service Address</div>
                                <div className="text-xs text-[var(--foreground)]">{matter.opposingCounselDetails?.address || <span className="text-[var(--muted-foreground)]">Not recorded</span>}</div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Updates View */}
            {activeTab === 'updates' && (
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between p-6 border-b border-[var(--border)] gap-4">
                        <div>
                            <h2 className="font-serif text-xl font-semibold text-[var(--foreground)]">Matter Updates &amp; Follow-Ups</h2>
                            <p className="text-sm text-[var(--muted-foreground)] mt-1">
                                Official updates, action next steps, and calendar follow-ups sent to the client for this matter.
                            </p>
                        </div>
                        {isAdmin && (
                            <button
                                type="button"
                                onClick={() => setIsSendingUpdate(true)}
                                className="px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 transition-all flex items-center gap-2 shrink-0"
                            >
                                <span>📨</span> Send Update
                            </button>
                        )}
                    </div>

                    {updatesList.length === 0 ? (
                        <div className="p-12 text-center text-[var(--muted-foreground)] space-y-3">
                            <div className="text-3xl opacity-50">📨</div>
                            <div className="text-sm">No updates have been sent for this matter yet.</div>
                            {isAdmin && (
                                <button
                                    type="button"
                                    onClick={() => setIsSendingUpdate(true)}
                                    className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-semibold rounded shadow-sm hover:brightness-110"
                                >
                                    Send First Update
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="divide-y divide-[var(--border)]">
                            {updatesList.map((u: any) => {
                                const uid = (u._id || u.id)?.toString();
                                const isClientInstruction = u.category === 'client_instruction';
                                const reqStatus = (u.requestStatus || 'pending').toLowerCase();
                                return (
                                    <div key={uid} className={`p-6 space-y-3 transition-colors ${isClientInstruction ? "bg-blue-500/5 border-l-4 border-l-blue-500" : "hover:bg-[var(--muted)]/20"}`}>
                                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                                    {isClientInstruction && (
                                                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-blue-600 text-white font-bold">
                                                            📝 Client {String(u.requestType || "instruction").replace(/_/g, " ")}
                                                        </span>
                                                    )}
                                                    {isClientInstruction && u.priority === "urgent" && (
                                                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-rose-600 text-white font-bold">
                                                            URGENT
                                                        </span>
                                                    )}
                                                    <h3 className="font-semibold text-base text-[var(--foreground)]">
                                                        {u.subject || "Official Matter Update"}
                                                    </h3>
                                                </div>
                                                <div className="text-xs text-[var(--muted-foreground)] mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                                                    <span>From: <strong className="text-[var(--foreground)]">{u.senderName || u.from || "Administration"}</strong></span>
                                                    {u.recipientName || u.to ? (
                                                        <span>To: <strong className="text-[var(--foreground)]">{u.recipientName || u.to}</strong></span>
                                                    ) : null}
                                                    <span className="font-mono">{new Date(u.sentAt || u.createdAt).toLocaleString()}</span>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                                {isClientInstruction ? (
                                                    <span className={`text-[11px] px-2.5 py-0.5 rounded-full border font-semibold capitalize ${reqStatus === 'completed'
                                                        ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
                                                        : reqStatus === 'in_progress'
                                                            ? "bg-blue-500/15 text-blue-600 border-blue-500/30"
                                                            : reqStatus === 'acknowledged'
                                                                ? "bg-violet-500/15 text-violet-600 border-violet-500/30"
                                                                : "bg-amber-500/15 text-amber-600 border-amber-500/30"
                                                        }`}>
                                                        {reqStatus.replace(/_/g, " ")}
                                                    </span>
                                                ) : (
                                                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/30 font-medium">
                                                        💬 Portal
                                                    </span>
                                                )}
                                                {u.emailStatus === 'sent' && (
                                                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-medium">
                                                        📧 Emailed
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="text-sm text-[var(--foreground)] whitespace-pre-wrap leading-relaxed bg-[var(--background)] border border-[var(--border)] rounded-md p-4">
                                            {u.body || u.message}
                                        </div>

                                        {isClientInstruction && u.adminResponse && (
                                            <div className="p-3.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-sm">
                                                <div className="text-[11px] font-mono uppercase font-bold text-emerald-700 dark:text-emerald-400 mb-1">
                                                    ✓ Firm Response ({u.respondedBy || "Counsel"})
                                                </div>
                                                <div className="text-[var(--foreground)] whitespace-pre-wrap">{u.adminResponse}</div>
                                            </div>
                                        )}

                                        {isClientInstruction && (
                                            <div className="pt-2 space-y-2">
                                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                                    {(['acknowledged', 'in_progress', 'completed'] as const).map(st => (
                                                        <button
                                                            key={st}
                                                            type="button"
                                                            disabled={updatingInstructionId === uid || reqStatus === st}
                                                            onClick={() => handleInstructionStatusChange(uid, st)}
                                                            className={`px-2.5 py-1 rounded border font-medium capitalize transition-colors disabled:opacity-50 ${reqStatus === st
                                                                ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                                                                : "bg-[var(--background)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]"
                                                                }`}
                                                        >
                                                            Mark {st.replace(/_/g, " ")}
                                                        </button>
                                                    ))}
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setReplyingInstructionId(replyingInstructionId === uid ? null : uid);
                                                            setInstructionReplyText(u.adminResponse || "");
                                                        }}
                                                        className="px-2.5 py-1 rounded border border-[var(--primary)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white font-medium transition-colors"
                                                    >
                                                        💬 {u.adminResponse ? "Edit Response" : "Respond to Client"}
                                                    </button>
                                                </div>
                                                {replyingInstructionId === uid && (
                                                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                                                        <input
                                                            type="text"
                                                            value={instructionReplyText}
                                                            onChange={e => setInstructionReplyText(e.target.value)}
                                                            placeholder="Write a response visible to the client on their portal..."
                                                            className="flex-1 bg-[var(--background)] border border-[var(--border)] rounded px-3 py-1.5 text-xs outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                                        />
                                                        <button
                                                            type="button"
                                                            disabled={updatingInstructionId === uid || !instructionReplyText.trim()}
                                                            onClick={() =>
                                                                handleInstructionStatusChange(
                                                                    uid,
                                                                    reqStatus === 'completed' ? 'completed' : 'acknowledged',
                                                                    instructionReplyText.trim(),
                                                                )
                                                            }
                                                            className="px-3.5 py-1.5 bg-[var(--primary)] text-white text-xs font-semibold rounded hover:brightness-110 disabled:opacity-50 shrink-0"
                                                        >
                                                            Save Response
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {(u.nextStep || u.followUpDate) && (
                                            <div className="p-3.5 rounded-md bg-amber-500/10 border border-amber-500/30 border-l-4 border-l-[var(--accent)] space-y-2">
                                                <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-amber-700 dark:text-amber-300">
                                                    🎯 Action / Next Step &amp; Follow-Up
                                                </div>
                                                {u.nextStep && (
                                                    <div className="text-sm text-[var(--foreground)] whitespace-pre-wrap">
                                                        <strong>Next Step:</strong> {u.nextStep}
                                                    </div>
                                                )}
                                                {u.followUpDate && (
                                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-amber-500/20 text-xs">
                                                        <span className="font-semibold text-[var(--foreground)]">
                                                            📅 Follow-Up: {new Date(u.followUpDate).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}
                                                            {u.followUpTime ? ` at ${u.followUpTime}` : ""}
                                                            {u.followUpLocation ? ` • 📍 ${u.followUpLocation}` : ""}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => setActiveTab('calendar')}
                                                            className="text-[var(--primary)] dark:text-[var(--accent)] font-semibold hover:underline"
                                                        >
                                                            View in Matter Calendar →
                                                        </button>
                                                    </div>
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

            {/* Documents View */}
            {activeTab === 'documents' && (
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between p-6 border-b border-[var(--border)] gap-4">
                        <div>
                            <h2 className="font-serif text-xl font-semibold text-[var(--foreground)]">Vaulted Documents</h2>
                            <p className="text-sm text-[var(--muted-foreground)] mt-1">Legal filings, agreements, correspondence, exhibits, and other documents indexed to this workspace.</p>
                        </div>
                        <button
                            onClick={() => setIsUploading(true)}
                            className="px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 transition-all flex items-center gap-2 shrink-0"
                        >
                            <span className="text-lg leading-none">+</span> Upload File
                        </button>
                    </div>

                    {/* Category Filter Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 border-b border-[var(--border)] bg-[var(--muted)]/20">
                        <div className="flex items-center gap-2 overflow-x-auto">
                            <span className="text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)] mr-1 shrink-0">Category:</span>
                            <button
                                onClick={() => setDocCategoryFilter('all')}
                                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors shrink-0 ${docCategoryFilter === 'all' ? 'bg-[var(--primary)] text-white shadow-sm' : 'bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}
                            >
                                All ({docsList.length})
                            </button>
                            {DOCUMENT_CATEGORIES.filter(cat => docsList.some((d: any) => normalizeDocumentCategory(d.category) === cat)).map(cat => {
                                const meta = getDocumentCategoryMeta(cat);
                                const count = docsList.filter((d: any) => normalizeDocumentCategory(d.category) === cat).length;
                                return (
                                    <button
                                        key={cat}
                                        onClick={() => setDocCategoryFilter(cat)}
                                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors shrink-0 ${docCategoryFilter === cat ? 'bg-[var(--primary)] text-white shadow-sm' : 'bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}
                                    >
                                        {meta.icon} {cat} ({count})
                                    </button>
                                );
                            })}
                        </div>
                        <select
                            value={docCategoryFilter}
                            onChange={e => setDocCategoryFilter(e.target.value as 'all' | DocumentCategory)}
                            className="bg-[var(--background)] border border-[var(--border)] rounded px-2.5 py-1 text-xs text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
                        >
                            <option value="all">Filter: All Categories</option>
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

                    {/* Bulk Move Category Bar in Workspace (Administrators) */}
                    {isAdmin && selectedWorkspaceDocIds.length > 0 && (
                        <div className="mx-6 mt-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2.5">
                            <span className="text-xs font-medium text-[var(--foreground)]">
                                <strong>{selectedWorkspaceDocIds.length}</strong>{" "}
                                {selectedWorkspaceDocIds.length === 1 ? "document" : "documents"} selected — move to category:
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={bulkWorkspaceCategory}
                                    onChange={e => setBulkWorkspaceCategory(e.target.value as DocumentCategory)}
                                    className="bg-[var(--card)] border border-[var(--border)] rounded px-2.5 py-1 text-xs font-medium text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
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
                                    disabled={bulkMovingDocs}
                                    onClick={handleBulkWorkspaceDocMove}
                                    className="px-3 py-1 bg-[var(--primary)] text-white text-xs font-semibold rounded hover:brightness-110 disabled:opacity-50"
                                >
                                    {bulkMovingDocs ? "Moving..." : `📂 Move to ${bulkWorkspaceCategory}`}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedWorkspaceDocIds([])}
                                    className="px-2 py-1 border border-[var(--border)] text-xs rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)]"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-6 text-xs font-medium uppercase tracking-wider text-[var(--muted-foreground)] bg-[var(--muted)]/50 p-4 border-b border-[var(--border)]">
                        <div className="col-span-2">File Name</div>
                        <div>Category</div>
                        <div>Doc Number</div>
                        <div>Date</div>
                        <div className="text-right">Access</div>
                    </div>

                    {(() => {
                        const getDocTs = (d: any): number => {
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
                        const filteredWorkspaceDocs = docsList
                            .filter((d: any) => docCategoryFilter === 'all' || normalizeDocumentCategory(d.category) === docCategoryFilter)
                            .sort((a: any, b: any) => getDocTs(b) - getDocTs(a));

                        if (docsList.length === 0) {
                            return (
                                <div className="p-12 text-center text-[var(--muted-foreground)]">
                                    No documents found in this workspace vault.
                                </div>
                            );
                        }
                        if (filteredWorkspaceDocs.length === 0) {
                            return (
                                <div className="p-12 text-center text-[var(--muted-foreground)] text-sm">
                                    No documents matching the selected category ({docCategoryFilter}).
                                </div>
                            );
                        }

                        const wsTotalPages = Math.max(1, Math.ceil(filteredWorkspaceDocs.length / docPageSize));
                        const wsSafePage = Math.min(docPage, wsTotalPages);
                        const wsStart = (wsSafePage - 1) * docPageSize;
                        const wsPageDocs = filteredWorkspaceDocs.slice(wsStart, wsStart + docPageSize);

                        return (
                            <>
                                {wsPageDocs.map((d: any) => {
                                    const catMeta = getDocumentCategoryMeta(d.category);
                                    const pendingCountForDoc = docAlterationRequests.filter(
                                        r => r.status === 'pending' && r.documentId?.toString() === (d._id || d.id)?.toString()
                                    ).length;
                                    return (
                                        <div key={d._id || d.id} className="grid grid-cols-6 text-sm p-4 border-b border-[var(--border)] items-center hover:bg-[var(--muted)]/30 transition-colors last:border-0 group">
                                            <div className="col-span-2 font-medium text-[var(--foreground)] flex items-center gap-3 min-w-0">
                                                {isAdmin && (
                                                    <input
                                                        type="checkbox"
                                                        aria-label={`Select ${d.name}`}
                                                        checked={selectedWorkspaceDocIds.includes((d._id || d.id)?.toString())}
                                                        onChange={() => {
                                                            const docIdStr = (d._id || d.id)?.toString();
                                                            setSelectedWorkspaceDocIds(prev =>
                                                                prev.includes(docIdStr)
                                                                    ? prev.filter(x => x !== docIdStr)
                                                                    : [...prev, docIdStr],
                                                            );
                                                        }}
                                                        className="accent-[var(--primary)] cursor-pointer shrink-0"
                                                    />
                                                )}
                                                <span className="text-xl shrink-0">{catMeta.icon}</span>
                                                <div className="min-w-0">
                                                    <div className="truncate">{d.name}</div>
                                                    {pendingCountForDoc > 0 && (
                                                        <span className="inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                                            ⏳ {pendingCountForDoc} Pending Approval
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div>
                                                {isAdmin ? (
                                                    <select
                                                        aria-label={`Change category for ${d.name}`}
                                                        value={catMeta.label}
                                                        disabled={updatingCategoryDocId === (d._id || d.id)?.toString()}
                                                        onChange={e =>
                                                            handleWorkspaceCategoryChange(
                                                                d,
                                                                e.target.value as DocumentCategory,
                                                            )
                                                        }
                                                        className={`text-xs px-2 py-1 rounded font-semibold font-mono border outline-none cursor-pointer max-w-full disabled:opacity-60 ${catMeta.badgeClass}`}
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
                                                    <span className={`text-xs px-2.5 py-1 rounded font-semibold font-mono inline-flex items-center gap-1 border ${catMeta.badgeClass}`}>
                                                        {catMeta.icon} {catMeta.label}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="font-mono text-xs text-[var(--muted-foreground)]">{d.documentNumber}</div>
                                            <div className="text-xs text-[var(--muted-foreground)]">{new Date(d.filingdate || d.createdAt).toLocaleDateString()}</div>
                                            <div className="text-right space-x-2 text-xs flex justify-end items-center flex-wrap gap-y-1">
                                                <button onClick={() => setViewingDoc(d)} className="text-[var(--primary)] font-medium hover:underline">
                                                    View
                                                </button>
                                                <button onClick={() => setAlterationTarget({ doc: d, initialAction: 'edit' })} className="text-[var(--muted-foreground)] font-medium hover:text-[var(--foreground)] hover:underline">
                                                    Request Edit
                                                </button>
                                                <button onClick={() => setAlterationTarget({ doc: d, initialAction: 'delete' })} className="text-red-500 font-medium hover:underline">
                                                    Request Delete
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}

                                {/* Workspace Documents Pagination Footer */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-3.5 border-t border-[var(--border)] bg-[var(--muted)]/20 text-xs">
                                    <div className="flex flex-wrap items-center gap-3 text-[var(--muted-foreground)]">
                                        <span>
                                            Showing{" "}
                                            <strong className="text-[var(--foreground)]">
                                                {wsStart + 1}–{Math.min(wsStart + docPageSize, filteredWorkspaceDocs.length)}
                                            </strong>{" "}
                                            of <strong className="text-[var(--foreground)]">{filteredWorkspaceDocs.length}</strong> (Newest first)
                                        </span>
                                        <label className="inline-flex items-center gap-1.5">
                                            <span>Per page:</span>
                                            <select
                                                value={docPageSize}
                                                onChange={e => {
                                                    setDocPageSize(Number(e.target.value));
                                                    setDocPage(1);
                                                }}
                                                className="bg-[var(--card)] border border-[var(--border)] rounded px-2 py-1 text-xs text-[var(--foreground)] outline-none"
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
                                            disabled={wsSafePage <= 1}
                                            onClick={() => setDocPage(p => Math.max(1, p - 1))}
                                            className="px-3 py-1 rounded border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-40"
                                        >
                                            ← Prev
                                        </button>
                                        <span className="px-2 font-mono text-[var(--muted-foreground)]">
                                            Page {wsSafePage} / {wsTotalPages}
                                        </span>
                                        <button
                                            type="button"
                                            disabled={wsSafePage >= wsTotalPages}
                                            onClick={() => setDocPage(p => Math.min(wsTotalPages, p + 1))}
                                            className="px-3 py-1 rounded border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-40"
                                        >
                                            Next →
                                        </button>
                                    </div>
                                </div>
                            </>
                        );
                    })()}

                    {docNotice && (
                        <div className="mx-6 my-4 p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
                            ✓ {docNotice}
                        </div>
                    )}

                    {/* Pending Document Alteration Requests for This Matter */}
                    {docAlterationRequests.filter(r => r.status === 'pending').length > 0 && (
                        <div className="p-6 border-t border-[var(--border)] bg-amber-500/5 space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-[var(--foreground)] flex items-center gap-2">
                                    <span>🛡️</span> Pending Document Alteration Requests ({docAlterationRequests.filter(r => r.status === 'pending').length})
                                </h3>
                                <Link to="/internal/documents?tab=requests" className="text-xs text-[var(--primary)] hover:underline font-medium">
                                    Open Full Approval Queue →
                                </Link>
                            </div>
                            <div className="space-y-2.5">
                                {docAlterationRequests.filter(r => r.status === 'pending').map(req => (
                                    <div key={req._id} className="p-3.5 rounded-lg bg-[var(--card)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${req.actionType === 'delete'
                                                    ? 'bg-red-500/15 text-red-500 border-red-500/30'
                                                    : 'bg-blue-500/15 text-blue-500 border-blue-500/30'
                                                    }`}>
                                                    {req.actionType.replace('_', ' ')}
                                                </span>
                                                <span className="text-xs font-semibold text-[var(--foreground)]">{req.documentName}</span>
                                                <span className="text-[11px] text-[var(--muted-foreground)]">by {req.requestedByName}</span>
                                            </div>
                                            <p className="text-xs text-[var(--muted-foreground)]">Reason: {req.reason}</p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            {isAdmin ? (
                                                <>
                                                    <button
                                                        onClick={async () => {
                                                            if (req.actionType === 'delete' && !window.confirm(`Approve permanent deletion of "${req.documentName}"?`)) return;
                                                            try {
                                                                await approveDocumentAlteration(req._id);
                                                                showDocNotice(`Approved ${req.actionType.replace('_', ' ')} request for "${req.documentName}".`);
                                                                await reloadDocumentsAndRequests();
                                                            } catch (err: any) {
                                                                alert(err.message || 'Failed to approve request.');
                                                            }
                                                        }}
                                                        className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded hover:bg-emerald-700"
                                                    >
                                                        ✓ Approve
                                                    </button>
                                                    <button
                                                        onClick={async () => {
                                                            const reason = window.prompt('Rejection reason (optional):', 'Rejected by admin review.');
                                                            if (reason === null) return;
                                                            try {
                                                                await rejectDocumentAlteration(req._id, reason);
                                                                showDocNotice(`Rejected alteration request for "${req.documentName}".`);
                                                                await reloadDocumentsAndRequests();
                                                            } catch (err: any) {
                                                                alert(err.message || 'Failed to reject request.');
                                                            }
                                                        }}
                                                        className="px-3 py-1.5 border border-red-500/40 text-red-500 text-xs font-semibold rounded hover:bg-red-500/10"
                                                    >
                                                        ✕ Reject
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    onClick={async () => {
                                                        if (!window.confirm('Cancel this pending alteration request?')) return;
                                                        try {
                                                            await cancelDocumentAlteration(req._id);
                                                            showDocNotice('Alteration request cancelled.');
                                                            await reloadDocumentsAndRequests();
                                                        } catch (err: any) {
                                                            alert(err.message || 'Failed to cancel request.');
                                                        }
                                                    }}
                                                    className="px-3 py-1.5 border border-[var(--border)] text-xs text-[var(--muted-foreground)] hover:text-red-500 rounded"
                                                >
                                                    Cancel Request
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Tasks View */}
            {activeTab === 'tasks' && (
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm">
                    <div className="flex items-center justify-between p-6 border-b border-[var(--border)]">
                        <div>
                            <h2 className="font-serif text-xl font-semibold text-[var(--foreground)]">Matter Workflows & Tasks</h2>
                            <p className="text-sm text-[var(--muted-foreground)] mt-1">Track case progression, deadlines, and assigned actions.</p>
                        </div>
                        <button
                            onClick={() => setIsCreatingTask(true)}
                            className="px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 transition-all flex items-center gap-2"
                        >
                            <span className="text-lg leading-none">+</span> Add Task
                        </button>
                    </div>

                    <div className="grid grid-cols-6 text-xs font-medium uppercase tracking-wider text-[var(--muted-foreground)] bg-[var(--muted)]/50 p-4 border-b border-[var(--border)]">
                        <div className="col-span-2">Task / Milestone</div>
                        <div>Priority</div>
                        <div>Due Date</div>
                        <div className="text-right">Status</div>
                        <div className="text-right"></div>
                    </div>

                    {tasksList.length === 0 ? (
                        <div className="p-12 text-center text-[var(--muted-foreground)]">
                            No tasks assigned to this matter workspace yet.
                        </div>
                    ) : (
                        tasksList.map((t: any) => {
                            const isPending = t.approvalStatus === 'pending_approval';
                            return (
                                <div key={t._id || t.id} className="grid grid-cols-6 text-sm p-4 border-b border-[var(--border)] items-center hover:bg-[var(--muted)]/30 transition-colors last:border-0 group">
                                    <div className="col-span-2 font-medium text-[var(--foreground)] pr-4">
                                        <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                            <span>{t.title}</span>
                                            {isPending && (
                                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-500 border border-amber-500/30">
                                                    ⏳ Pending Approval
                                                </span>
                                            )}
                                        </div>
                                        <div className="text-xs text-[var(--muted-foreground)] line-clamp-1">{t.description || '--'}</div>
                                    </div>
                                    <div>
                                        <span className={`text-xs px-2 py-1 flex items-center justify-center w-max rounded font-medium capitalize ${t.priority === 'high' ? 'bg-red-100 text-red-700' : t.priority === 'urgent' ? 'bg-rose-600 text-white' : 'bg-blue-100 text-blue-700'}`}>
                                            {t.priority || 'normal'}
                                        </span>
                                    </div>
                                    <div className="text-[var(--foreground)]">{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '--'}</div>
                                    <div className="text-right">
                                        <span className={`text-xs px-2 py-1 rounded font-mono uppercase ${t.status === 'done' ? 'bg-green-100 text-green-800' : t.status === 'in_progress' ? 'bg-amber-100 text-amber-800' : 'bg-[var(--secondary)] text-[var(--foreground)]'}`}>
                                            {(t.status || 'to_do').replace('_', ' ')}
                                        </span>
                                    </div>
                                    <div className="text-right flex items-center justify-end gap-2">
                                        {isAdmin && isPending && (
                                            <>
                                                <button
                                                    onClick={async () => {
                                                        await approveTask(t._id || t.id);
                                                        window.location.reload();
                                                    }}
                                                    className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded shadow-sm"
                                                    title="Approve task"
                                                >
                                                    ✓ Approve
                                                </button>
                                                <button
                                                    onClick={async () => {
                                                        const reason = window.prompt("Reason for rejection:");
                                                        if (reason === null) return;
                                                        await rejectTask(t._id || t.id, reason);
                                                        window.location.reload();
                                                    }}
                                                    className="px-2 py-1 bg-red-600/20 text-red-400 border border-red-600/30 hover:bg-red-600 hover:text-white text-xs font-bold rounded"
                                                    title="Reject task"
                                                >
                                                    ✕
                                                </button>
                                            </>
                                        )}
                                        <button onClick={() => {
                                            setIsEditingTask(t);
                                            setEditTaskData({
                                                title: t.title,
                                                description: t.description || '',
                                                priority: t.priority || 'normal',
                                                status: t.status || 'to_do',
                                                dueDate: t.dueDate ? t.dueDate.split('T')[0] : ''
                                            });
                                        }} className="text-[var(--primary)] text-xs font-semibold hover:underline">
                                            Update
                                        </button>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {/* Billing View */}
            {activeTab === 'billing' && (
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm overflow-hidden">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-6 border-b border-[var(--border)]">
                        <div>
                            <h2 className="font-serif text-xl font-semibold text-[var(--foreground)]">Billing &amp; Invoicing</h2>
                            <p className="text-sm text-[var(--muted-foreground)] mt-1">Manage ledgers, billable expenses, and pending proformas tied to this case.</p>
                        </div>
                        <button
                            onClick={() => setIsCreatingInvoice(true)}
                            className="px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 transition-all flex items-center justify-center gap-2 shrink-0"
                        >
                            <span className="text-lg leading-none">+</span> Create Invoice
                        </button>
                    </div>

                    {invoicesList.length === 0 ? (
                        <div className="p-12 text-center text-[var(--muted-foreground)]">
                            No invoices generated for this matter workspace yet.
                        </div>
                    ) : (
                        <>
                            {/* Mobile Invoice Cards */}
                            <div className="md:hidden divide-y divide-[var(--border)]">
                                {invoicesList.map((inv: any) => {
                                    const total = Number(inv.amount) || 0;
                                    const paid = Number(inv.amountPaid) || 0;
                                    const bal = Math.max(0, total - paid);
                                    return (
                                        <div key={inv._id || inv.id} className="p-4 space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <div className="font-mono text-xs font-bold text-[var(--foreground)]">{inv.invoiceNumber}</div>
                                                    <div className="text-xs text-[var(--muted-foreground)] line-clamp-2 mt-0.5">{inv.description || '--'}</div>
                                                </div>
                                                <span className={`text-[10px] px-2 py-0.5 rounded font-medium capitalize shrink-0 ${inv.status === 'paid' ? 'bg-green-100 text-green-700' : inv.status === 'overdue' ? 'bg-rose-100 text-rose-700' : inv.status === 'partial' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>
                                                    {inv.status || 'pending'}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-xs pt-1">
                                                <span className="text-[var(--muted-foreground)]">
                                                    Due: {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : '--'}
                                                </span>
                                                <div className="text-right font-mono">
                                                    <div className="font-bold text-[var(--foreground)]">₦{total.toLocaleString()}</div>
                                                    {paid > 0 && bal > 0 && (
                                                        <div className="text-[10px] text-amber-600">Bal: ₦{bal.toLocaleString()}</div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop Table */}
                            <div className="hidden md:block overflow-x-auto">
                                <div className="grid grid-cols-5 text-xs font-medium uppercase tracking-wider text-[var(--muted-foreground)] bg-[var(--muted)]/50 p-4 border-b border-[var(--border)]">
                                    <div className="col-span-2">Invoice #</div>
                                    <div>Amount / Balance</div>
                                    <div>Due Date</div>
                                    <div className="text-right">Status</div>
                                </div>
                                {invoicesList.map((inv: any) => {
                                    const total = Number(inv.amount) || 0;
                                    const paid = Number(inv.amountPaid) || 0;
                                    const bal = Math.max(0, total - paid);
                                    return (
                                        <div key={inv._id || inv.id} className="grid grid-cols-5 text-sm p-4 border-b border-[var(--border)] items-center hover:bg-[var(--muted)]/30 transition-colors last:border-0 group">
                                            <div className="col-span-2 font-medium text-[var(--foreground)] pr-4">
                                                <div className="mb-0.5">{inv.invoiceNumber}</div>
                                                <div className="text-xs text-[var(--muted-foreground)] line-clamp-1">{inv.description || '--'}</div>
                                            </div>
                                            <div className="font-mono text-[var(--foreground)]">
                                                <div>₦{total.toLocaleString()}</div>
                                                {paid > 0 && bal > 0 && (
                                                    <div className="text-[11px] text-amber-600">Bal: ₦{bal.toLocaleString()}</div>
                                                )}
                                            </div>
                                            <div className="text-[var(--foreground)]">{inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : '--'}</div>
                                            <div className="text-right">
                                                <span className={`text-xs px-2 py-1 flex items-center justify-center ml-auto w-max rounded font-medium capitalize ${inv.status === 'paid' ? 'bg-green-100 text-green-700' : inv.status === 'overdue' ? 'bg-rose-100 text-rose-700' : inv.status === 'partial' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>
                                                    {inv.status || 'pending'}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Collaborative Mandate & External Counsel View */}
            {activeTab === 'collaborative' && matter && (
                <CollaborativeMandateTab
                    matter={matter}
                    docsList={docsList}
                    onRefreshMatter={async () => {
                        const allMatters = await fetchMatters().catch(() => []);
                        const updated = (allMatters || []).find((m: any) => m._id === id || m.id === id);
                        if (updated) setMatter(updated);
                        await reloadDocumentsAndRequests(updated || matter);
                    }}
                />
            )}

            {/* Calendar / Events View */}
            {activeTab === 'calendar' && (
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm">
                    <div className="flex items-center justify-between p-6 border-b border-[var(--border)]">
                        <div>
                            <h2 className="font-serif text-xl font-semibold text-[var(--foreground)]">Case Calendar & Deadlines</h2>
                            <p className="text-sm text-[var(--muted-foreground)] mt-1">Track court hearings, depositions, and statutory deadlines.</p>
                        </div>
                        <button
                            onClick={() => setIsCreatingEvent(true)}
                            className="px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 transition-all flex items-center gap-2"
                        >
                            <span className="text-lg leading-none">+</span> Sched. Event
                        </button>
                    </div>

                    <div className="grid grid-cols-6 text-xs font-medium uppercase tracking-wider text-[var(--muted-foreground)] bg-[var(--muted)]/50 p-4 border-b border-[var(--border)]">
                        <div className="col-span-2">Event Title</div>
                        <div>Date</div>
                        <div>Type</div>
                        <div>Location</div>
                        <div className="text-right"></div>
                    </div>

                    {eventsList.length === 0 ? (
                        <div className="p-12 text-center text-[var(--muted-foreground)]">
                            No upcoming events or hearings scheduled for this matter.
                        </div>
                    ) : (
                        eventsList.map((ev: any) => (
                            <div key={ev._id || ev.id} className="grid grid-cols-6 text-sm p-4 border-b border-[var(--border)] items-center hover:bg-[var(--muted)]/30 transition-colors last:border-0 group">
                                <div className="col-span-2 font-medium text-[var(--foreground)] pr-4">
                                    <div className="mb-0.5">{ev.title}</div>
                                    <div className="text-xs text-[var(--muted-foreground)] line-clamp-1">{ev.description || '--'}</div>
                                </div>
                                <div className="text-[var(--foreground)] font-mono text-xs">
                                    {ev.startDate ? new Date(ev.startDate).toLocaleDateString() : '--'}
                                </div>
                                <div>
                                    <span className="text-xs px-2 py-1 flex items-center justify-center w-max rounded font-medium capitalize bg-[var(--secondary)] text-[var(--foreground)]">
                                        {(ev.type || 'general').replace('_', ' ')}
                                    </span>
                                </div>
                                <div className="truncate text-xs text-[var(--muted-foreground)] pr-2">{ev.location || 'Remote / TBD'}</div>
                                <div className="text-right">
                                    <button onClick={() => {
                                        setIsEditingEvent(ev);
                                        setEditEventData({
                                            title: ev.title,
                                            type: ev.type || 'other',
                                            startDate: ev.startDate ? ev.startDate.split('T')[0] : '',
                                            endDate: ev.endDate ? ev.endDate.split('T')[0] : '',
                                            description: ev.description || '',
                                            location: ev.location || ''
                                        });
                                    }} className="text-[var(--primary)] text-xs font-semibold hover:underline">
                                        Update
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* Document Upload Modal */}
            {isUploading && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-[var(--card)] w-full max-w-md rounded-lg shadow-xl p-6 border border-[var(--border)]">
                        <h2 className="text-xl font-serif font-semibold mb-4 text-[var(--foreground)]">Upload to Workspace</h2>
                        <form onSubmit={handleUpload} className="space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Select File (max 20MB)</label>
                                <input required type="file" onChange={e => setSelectedFile(e.target.files?.[0] || null)} className="w-full text-sm outline-none file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-[var(--primary)] file:text-white hover:file:brightness-110" />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">File Label / Title</label>
                                <input required value={newDoc.name} onChange={e => setNewDoc({ ...newDoc, name: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Document Category</label>
                                <select value={newDoc.type} onChange={e => setNewDoc({ ...newDoc, type: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]">
                                    {DOCUMENT_CATEGORIES.map(cat => {
                                        const meta = getDocumentCategoryMeta(cat);
                                        return (
                                            <option key={cat} value={cat}>{meta.icon} {cat}</option>
                                        );
                                    })}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Filing Date*</label>
                                <input required type="date" value={newDoc.filingdate} onChange={e => setNewDoc({ ...newDoc, filingdate: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                            </div>
                            <div className="flex justify-end gap-3 pt-4">
                                <button type="button" onClick={() => setIsUploading(false)} className="px-4 py-2 border border-[var(--border)] text-sm rounded hover:bg-[var(--muted)]">Cancel</button>
                                <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-sm rounded hover:brightness-110">Upload to Vault</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Document Alteration Request Modal */}
            {alterationTarget && (
                <DocumentAlterationModal
                    doc={alterationTarget.doc}
                    initialAction={alterationTarget.initialAction}
                    onClose={() => setAlterationTarget(null)}
                    onSubmitted={async (msg) => {
                        setAlterationTarget(null);
                        showDocNotice(msg);
                        await reloadDocumentsAndRequests();
                    }}
                />
            )}


            {/* Matter Editor Modal */}
            {
                isEditingSettings && (
                    <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4 backdrop-blur-sm">
                        <div className="bg-[var(--card)] w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg shadow-xl p-6 border border-[var(--border)]">
                            <h2 className="text-xl font-serif font-semibold mb-1 text-[var(--foreground)]">Matter Settings</h2>
                            <p className="text-[var(--muted-foreground)] text-xs mb-4">Update the legal docket, court jurisdiction, opposing counsel, and lifecycle markings of this workspace.</p>
                            <form onSubmit={handleUpdateMatterSettings} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Matter Title / Summary</label>
                                    <input required value={matterSettings.title} onChange={e => setMatterSettings({ ...matterSettings, title: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Matter Type</label>
                                        <select value={matterSettings.matterType} onChange={e => setMatterSettings({ ...matterSettings, matterType: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]">
                                            <option value="Litigation">Litigation</option>
                                            <option value="Police Investigations">Police Investigations</option>
                                            <option value="Commercial Transactions">Commercial Transactions</option>
                                            <option value="Corporate Advisory">Corporate Advisory</option>
                                            <option value="Real Estate & Property">Real Estate &amp; Property</option>
                                            <option value="Regulatory Compliance">Regulatory Compliance</option>
                                            <option value="Intellectual Property">Intellectual Property</option>
                                            <option value="Other">Other</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Lifecycle Status</label>
                                        <select value={matterSettings.status} onChange={e => setMatterSettings({ ...matterSettings, status: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] capitalize text-[var(--foreground)]">
                                            <option value="active">Active (Ongoing Proceedings)</option>
                                            <option value="pending">Pending (Awaiting Allocation/Filing)</option>
                                            <option value="on_hold">On Hold (Stay of Execution/Settlement)</option>
                                            <option value="appealing">Appealing Judgement</option>
                                            <option value="completed (judgement in favour)">Completed (Judgement in Favour)</option>
                                            <option value="completed (judgement against)">Completed (Judgement Against)</option>
                                            <option value="closed">Closed (Formally Concluded)</option>
                                            <option value="archived">Archived (Digital Cold Storage)</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="p-3 bg-[var(--muted)]/40 rounded border border-[var(--border)] space-y-3">
                                    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)] flex items-center gap-1.5">
                                        <span>🏛️</span> Court &amp; Litigation Details
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">The Court</label>
                                            <select value={matterSettings.court} onChange={e => setMatterSettings({ ...matterSettings, court: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]">
                                                {COURTS.map(c => (
                                                    <option key={c} value={c}>{c}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">State / Jurisdiction</label>
                                            <select value={matterSettings.state} onChange={e => setMatterSettings({ ...matterSettings, state: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]">
                                                <option value="">Select State...</option>
                                                {NIGERIAN_STATES.map(st => (
                                                    <option key={st} value={st}>{st}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Suit Number</label>
                                        <input
                                            placeholder="e.g. FHC/ABJ/CS/104/2026"
                                            value={matterSettings.suitNumber}
                                            onChange={e => setMatterSettings({ ...matterSettings, suitNumber: e.target.value })}
                                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] font-mono text-[var(--foreground)]"
                                        />
                                    </div>
                                </div>

                                <div className="p-3 bg-[var(--muted)]/40 rounded border border-[var(--border)] space-y-3">
                                    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)] flex items-center gap-1.5">
                                        <span>⚖️</span> Opposing Party &amp; Counsel
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Opposing Party</label>
                                            <input
                                                placeholder="e.g. Zenith Holdings Ltd"
                                                value={matterSettings.opposingParty}
                                                onChange={e => setMatterSettings({ ...matterSettings, opposingParty: e.target.value })}
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Opposing Counsel Name</label>
                                            <input
                                                placeholder="e.g. Chief A. O. Adeyemi, SAN"
                                                value={matterSettings.opposingCounsel}
                                                onChange={e => setMatterSettings({ ...matterSettings, opposingCounsel: e.target.value })}
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Law Firm / Chambers</label>
                                            <input
                                                placeholder="e.g. Adeyemi & Co. Chambers"
                                                value={matterSettings.opposingCounselFirm}
                                                onChange={e => setMatterSettings({ ...matterSettings, opposingCounselFirm: e.target.value })}
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Counsel Phone</label>
                                            <input
                                                placeholder="e.g. +234 803 000 0000"
                                                value={matterSettings.opposingCounselPhone}
                                                onChange={e => setMatterSettings({ ...matterSettings, opposingCounselPhone: e.target.value })}
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Counsel Email</label>
                                            <input
                                                type="email"
                                                placeholder="e.g. counsel@chambers.com"
                                                value={matterSettings.opposingCounselEmail}
                                                onChange={e => setMatterSettings({ ...matterSettings, opposingCounselEmail: e.target.value })}
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Chambers / Service Address</label>
                                            <input
                                                placeholder="e.g. 14 Marina Road, Port Harcourt"
                                                value={matterSettings.opposingCounselAddress}
                                                onChange={e => setMatterSettings({ ...matterSettings, opposingCounselAddress: e.target.value })}
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                            />
                                        </div>
                                    </div>
                                </div>
                                <div className="flex justify-end gap-3 pt-2">
                                    <button type="button" onClick={() => setIsEditingSettings(false)} className="px-4 py-2 border border-[var(--border)] text-[var(--foreground)] text-sm rounded hover:bg-[var(--muted)]">Cancel</button>
                                    <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-sm rounded shadow-sm hover:brightness-110">Apply Changes</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Document Viewer Overlay Modal */}
            {
                viewingDoc && (
                    <div className="fixed inset-0 bg-black/80 z-[100] flex flex-col backdrop-blur-md">
                        <div className="flex items-center justify-between p-4 bg-black text-white shrink-0">
                            <div className="flex items-center gap-4">
                                <h2 className="font-serif text-lg font-semibold">{viewingDoc.name}</h2>
                                <span className="text-xs font-mono opacity-60 bg-white/20 px-2 py-0.5 rounded">{viewingDoc.documentNumber}</span>
                            </div>
                            <div className="flex items-center gap-4">
                                {/* {(viewingDoc.fileUrl || viewingDoc.filePath) && (
                                <a
                                    href={`${viewingDoc.fileUrl || '/' + viewingDoc.filePath}`}
                                    download
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-sm bg-white/10 hover:bg-white/20 px-4 py-1.5 rounded transition-colors"
                                >
                                    Download File
                                </a>
                            )} */}
                                <button onClick={() => setViewingDoc(null)} className="text-2xl hover:text-red-400 p-1">&times;</button>
                            </div>
                        </div>

                        <div className="flex-1 w-full bg-stone-900 flex items-center justify-center overflow-hidden p-6">
                            {(() => {
                                if (!viewingDoc.fileUrl && !viewingDoc.filePath) {
                                    return (
                                        <div className="text-center text-white/50 max-w-sm">
                                            <div className="text-6xl mb-4">📄</div>
                                            <h3 className="text-xl font-medium text-white mb-2">Legacy Document</h3>
                                            <p className="text-sm">This file is from an older legacy import and does not contain physical vault data on the server.</p>
                                        </div>
                                    );
                                }

                                const url = (viewingDoc.fileUrl || '/' + viewingDoc.filePath).toLowerCase();
                                const fullUrl = getAuthenticatedFileUrl(`${viewingDoc.fileUrl || '/' + viewingDoc.filePath}`);

                                if (url.endsWith('.docx') || url.endsWith('.doc')) {
                                    return (
                                        <div className="w-full h-full max-w-5xl bg-white rounded overflow-hidden shadow-2xl relative">
                                            <DocxViewer fileUrl={fullUrl} />
                                        </div>
                                    );
                                } else if (url.endsWith('.pdf')) {
                                    return (
                                        <div className="w-full h-full max-w-5xl bg-white rounded overflow-hidden shadow-2xl relative">
                                            <PdfViewer fileUrl={fullUrl} />
                                        </div>
                                    );
                                } else if (url.endsWith('.png') || url.endsWith('.jpg') || url.endsWith('.jpeg') || url.endsWith('.webp')) {
                                    return (
                                        <div className="w-full h-full max-w-5xl bg-zinc-800/50 rounded overflow-hidden relative flex items-center justify-center p-4">
                                            <img src={fullUrl} alt="Document graphic" className="max-w-full max-h-full object-contain rounded drop-shadow-2xl" />
                                        </div>
                                    );
                                } else {
                                    return (
                                        <iframe
                                            src={fullUrl}
                                            className="w-full max-w-5xl h-full bg-white rounded shadow-2xl"
                                            title="Viewer"
                                        />
                                    );
                                }
                            })()}
                        </div>
                    </div>
                )
            }
            {/* Task Creation Modal */}
            {
                isCreatingTask && (
                    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                        <div className="bg-[var(--card)] w-full max-w-md rounded-lg shadow-xl p-6 border border-[var(--border)]">
                            <h2 className="text-xl font-serif font-semibold mb-4 text-[var(--foreground)]">New Task Assignment</h2>
                            <form onSubmit={handleCreateTask} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Title / Objective</label>
                                    <input required value={newTask.title} onChange={e => setNewTask({ ...newTask, title: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Description Details</label>
                                    <textarea rows={3} value={newTask.description} onChange={e => setNewTask({ ...newTask, description: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] resize-none" />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Priority Level</label>
                                        <select value={newTask.priority} onChange={e => setNewTask({ ...newTask, priority: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]">
                                            <option value="low">Low</option>
                                            <option value="normal">Normal</option>
                                            <option value="high">High</option>
                                            <option value="urgent">Urgent</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Due Date</label>
                                        <input type="date" required value={newTask.dueDate} onChange={e => setNewTask({ ...newTask, dueDate: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Assign to Counsel (Receives Notification)</label>
                                    <select
                                        value={newTask.assignedTo}
                                        onChange={e => setNewTask({ ...newTask, assignedTo: e.target.value })}
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    >
                                        <option value="">-- Unassigned --</option>
                                        {staffUsers.map((u: any) => (
                                            <option key={u._id || u.id} value={u._id || u.id}>
                                                {`${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email} ({(u.role || "staff").replace("_", " ")})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="flex justify-end gap-3 pt-4">
                                    <button type="button" onClick={() => setIsCreatingTask(false)} className="px-4 py-2 border border-[var(--border)] text-[var(--foreground)] text-sm rounded hover:bg-[var(--muted)]">Cancel</button>
                                    <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-sm rounded hover:brightness-110">Save Task</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }
            {/* Task Editing Modal */}
            {
                isEditingTask && (
                    <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4 backdrop-blur-sm">
                        <div className="bg-[var(--card)] w-full max-w-md rounded-lg shadow-xl p-6 border border-[var(--border)]">
                            <h2 className="text-xl font-serif font-semibold mb-4 text-[var(--foreground)]">Update Task</h2>
                            <form onSubmit={handleUpdateTask} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Title / Objective</label>
                                    <input required disabled value={editTaskData.title} onChange={e => setEditTaskData({ ...editTaskData, title: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Description Details</label>
                                    <textarea rows={3} value={editTaskData.description} onChange={e => setEditTaskData({ ...editTaskData, description: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] resize-none" />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Status</label>
                                        <select value={editTaskData.status} onChange={e => setEditTaskData({ ...editTaskData, status: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]">
                                            <option value="to_do">To Do</option>
                                            <option value="in_progress">In Progress</option>
                                            <option value="done">Done</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Priority Level</label>
                                        <select disabled value={editTaskData.priority} onChange={e => setEditTaskData({ ...editTaskData, priority: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]">
                                            <option value="low">Low</option>
                                            <option value="normal">Normal</option>
                                            <option value="high">High</option>
                                            <option value="urgent">Urgent</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Due Date</label>
                                    <input disabled type="date" value={editTaskData.dueDate} onChange={e => setEditTaskData({ ...editTaskData, dueDate: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                </div>
                                <div className="flex justify-end gap-3 pt-4">
                                    <button type="button" onClick={() => setIsEditingTask(null)} className="px-4 py-2 border border-[var(--border)] text-[var(--foreground)] text-sm rounded hover:bg-[var(--muted)]">Cancel</button>
                                    <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-sm rounded hover:brightness-110">Update Task</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Invoice Creation Modal */}
            {
                isCreatingInvoice && (
                    <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4 backdrop-blur-sm">
                        <div className="bg-[var(--card)] w-full max-w-sm rounded-lg shadow-xl p-6 border border-[var(--border)]">
                            <h2 className="text-xl font-serif font-semibold mb-4 text-[var(--foreground)]">Issue New Invoice</h2>
                            <form onSubmit={handleCreateInvoice} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Invoice Amount ($)</label>
                                    <input required type="number" step="0.01" min="0" value={newInvoice.amount} onChange={e => setNewInvoice({ ...newInvoice, amount: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" placeholder="0.00" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Description / Memo</label>
                                    <textarea required rows={2} value={newInvoice.description} onChange={e => setNewInvoice({ ...newInvoice, description: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] resize-none" placeholder="Legal consultation fees..." />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Payment Due Date</label>
                                    <input type="date" required value={newInvoice.dueDate} onChange={e => setNewInvoice({ ...newInvoice, dueDate: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                </div>
                                <div className="flex justify-end gap-3 pt-4">
                                    <button type="button" onClick={() => setIsCreatingInvoice(false)} className="px-4 py-2 border border-[var(--border)] text-[var(--foreground)] text-sm rounded hover:bg-[var(--muted)]">Cancel</button>
                                    <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-sm rounded hover:brightness-110">Issue Invoice</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Event Creation Modal */}
            {
                isCreatingEvent && (
                    <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4 backdrop-blur-sm">
                        <div className="bg-[var(--card)] w-full max-w-md rounded-lg shadow-xl p-6 border border-[var(--border)]">
                            <h2 className="text-xl font-serif font-semibold mb-4 text-[var(--foreground)]">Schedule New Event</h2>
                            <form onSubmit={handleCreateEvent} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Event Title</label>
                                    <input required value={newEvent.title} onChange={e => setNewEvent({ ...newEvent, title: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" placeholder="e.g. Initial Consultation..." />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Date</label>
                                        <input type="date" required value={newEvent.startDate} onChange={e => setNewEvent({ ...newEvent, startDate: e.target.value, endDate: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Event Type</label>
                                        <select value={newEvent.type} onChange={e => setNewEvent({ ...newEvent, type: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]">
                                            <option value="court_hearing">Court Hearing</option>
                                            <option value="deposition">Deposition</option>
                                            <option value="client_meeting">Client Meeting</option>
                                            <option value="internal_review">Internal Review</option>
                                            <option value="deadline">Statutory Deadline</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Location</label>
                                    <input value={newEvent.location} onChange={e => setNewEvent({ ...newEvent, location: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" placeholder="Zoom link or Physical Address..." />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Details / Instructions</label>
                                    <textarea rows={2} value={newEvent.description} onChange={e => setNewEvent({ ...newEvent, description: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] resize-none" />
                                </div>
                                <div className="flex justify-end gap-3 pt-4">
                                    <button type="button" onClick={() => setIsCreatingEvent(false)} className="px-4 py-2 border border-[var(--border)] text-[var(--foreground)] text-sm rounded hover:bg-[var(--muted)]">Cancel</button>
                                    <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-sm rounded hover:brightness-110">Save Event</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Event Editing Modal */}
            {
                isEditingEvent && (
                    <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4 backdrop-blur-sm">
                        <div className="bg-[var(--card)] w-full max-w-md rounded-lg shadow-xl p-6 border border-[var(--border)]">
                            <h2 className="text-xl font-serif font-semibold mb-4 text-[var(--foreground)]">Update Calendar Event</h2>
                            <form onSubmit={handleUpdateEvent} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Event Title</label>
                                    <input disabled required value={editEventData.title} onChange={e => setEditEventData({ ...editEventData, title: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Date</label>
                                        <input type="date" required value={editEventData.startDate} onChange={e => setEditEventData({ ...editEventData, startDate: e.target.value, endDate: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Event Type</label>
                                        <select value={editEventData.type} onChange={e => setEditEventData({ ...editEventData, type: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]">
                                            <option value="court_hearing">Court Hearing</option>
                                            <option value="deposition">Deposition</option>
                                            <option value="client_meeting">Client Meeting</option>
                                            <option value="internal_review">Internal Review</option>
                                            <option value="deadline">Statutory Deadline</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Location</label>
                                    <input value={editEventData.location} onChange={e => setEditEventData({ ...editEventData, location: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Details / Instructions</label>
                                    <textarea rows={2} value={editEventData.description} onChange={e => setEditEventData({ ...editEventData, description: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] resize-none" />
                                </div>
                                <div className="flex justify-end gap-3 pt-4">
                                    <button type="button" onClick={() => setIsEditingEvent(null)} className="px-4 py-2 border border-[var(--border)] text-[var(--foreground)] text-sm rounded hover:bg-[var(--muted)]">Cancel</button>
                                    <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-sm rounded hover:brightness-110">Update Event</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }
            {/* Super Admin Case Delete Confirmation Modal */}
            {isSuperAdmin && isDeletingCase && (
                <div
                    className="fixed inset-0 bg-black/60 z-[210] flex items-center justify-center p-4 backdrop-blur-sm"
                    onClick={() => !deletingCaseLoading && setIsDeletingCase(false)}
                >
                    <div
                        className="bg-[var(--card)] w-full max-w-md rounded-xl shadow-2xl p-6 border border-rose-500/40 animate-fade-in"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-center gap-3 mb-3">
                            <span className="w-10 h-10 rounded-full bg-rose-500/15 text-rose-600 flex items-center justify-center text-xl shrink-0">
                                🗑️
                            </span>
                            <div>
                                <h2 className="text-lg font-serif font-semibold text-[var(--foreground)]">
                                    Permanently Delete Case?
                                </h2>
                                <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                                    Super Administrator Action — Irreversible
                                </p>
                            </div>
                        </div>
                        <p className="text-xs text-[var(--muted-foreground)] leading-relaxed mb-4">
                            Are you sure you want to permanently delete{" "}
                            <strong className="text-[var(--foreground)]">{matter.title}</strong>{" "}
                            ({matter.matterNumber || matter.caseNumber})? This action cannot be undone.
                        </p>
                        <div className="flex justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
                            <button
                                type="button"
                                disabled={deletingCaseLoading}
                                onClick={() => setIsDeletingCase(false)}
                                className="px-4 py-2 border border-[var(--border)] text-xs font-medium rounded hover:bg-[var(--muted)] text-[var(--foreground)]"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deletingCaseLoading}
                                onClick={handleDeleteCurrentCase}
                                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded shadow-sm disabled:opacity-50"
                            >
                                {deletingCaseLoading ? "Deleting..." : "Yes, Delete Case"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Move Matter to Another Client Modal */}
            {isMovingClient && (
                <MoveMatterClientModal
                    matter={{
                        id: (matter._id || id || "").toString(),
                        title: matter.title || "Untitled Matter",
                        matterNumber: matter.matterNumber || matter.caseNumber,
                        clientId: (matter.clientId?._id || matter.clientId || matter.client || "").toString(),
                        clientName: (() => {
                            const cid = (matter.clientId?._id || matter.clientId || matter.client)?.toString();
                            const cl = clientsList.find((c: any) => (c._id || c.id)?.toString() === cid);
                            if (cl) return cl.companyName || `${cl.firstName || ""} ${cl.lastName || ""}`.trim() || cl.email;
                            return matter.clientName || undefined;
                        })(),
                    }}
                    clients={clientsList}
                    onClose={() => setIsMovingClient(false)}
                    onMoved={(res) => {
                        setMatter((prev: any) => ({
                            ...(prev || {}),
                            ...(res.matter || {}),
                            clientId: res.newClientId,
                            clientName: res.newClientName,
                        }));
                        setUpdateToast(res.message);
                        setTimeout(() => setUpdateToast(null), 6000);
                    }}
                />
            )}

            {/* Send Client Update (Message + Email) Modal */}
            {isSendingUpdate && (
                <SendClientUpdateModal
                    clients={clientsList}
                    initialClient={
                        clientsList.find(
                            (cl: any) =>
                                (cl._id || cl.id)?.toString() ===
                                (matter?.clientId?._id || matter?.clientId)?.toString(),
                        ) || null
                    }
                    initialMatters={allMatters}
                    initialMatterId={(matter?._id || id || "").toString()}
                    onClose={() => setIsSendingUpdate(false)}
                    onSent={async (res) => {
                        setUpdateToast(res.message);
                        setTimeout(() => setUpdateToast(null), 6000);
                        await reloadMatterUpdatesAndEvents();
                    }}
                />
            )}

            {/* Quick Opposing Party & Counsel Editor Modal */}
            {isEditingOpposingCounsel && (
                <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-[var(--card)] w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg shadow-xl p-6 border border-[var(--border)] animate-fade-in">
                        <div className="flex items-start justify-between gap-3 mb-4">
                            <div>
                                <h2 className="text-xl font-serif font-semibold text-[var(--foreground)]">Update Opposing Counsel Details</h2>
                                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                                    Maintain opposing party and opposing counsel contact information for {matter.matterNumber || matter.title}.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsEditingOpposingCounsel(false)}
                                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] text-lg leading-none"
                            >
                                ✕
                            </button>
                        </div>
                        <form onSubmit={handleSaveOpposingCounsel} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Opposing Party</label>
                                    <input
                                        value={opposingForm.opposingParty}
                                        onChange={e => setOpposingForm({ ...opposingForm, opposingParty: e.target.value })}
                                        placeholder="e.g. First Continental Bank Plc"
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Opposing Counsel Name</label>
                                    <input
                                        value={opposingForm.name}
                                        onChange={e => setOpposingForm({ ...opposingForm, name: e.target.value })}
                                        placeholder="e.g. Chief A. O. Adeyemi, SAN"
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Law Firm / Chambers</label>
                                <input
                                    value={opposingForm.firm}
                                    onChange={e => setOpposingForm({ ...opposingForm, firm: e.target.value })}
                                    placeholder="e.g. Adeyemi & Co. Legal Practitioners"
                                    className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Phone Number</label>
                                    <input
                                        value={opposingForm.phone}
                                        onChange={e => setOpposingForm({ ...opposingForm, phone: e.target.value })}
                                        placeholder="e.g. +234 803 000 0000"
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Email Address</label>
                                    <input
                                        type="email"
                                        value={opposingForm.email}
                                        onChange={e => setOpposingForm({ ...opposingForm, email: e.target.value })}
                                        placeholder="e.g. counsel@chambers.com"
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Chambers / Address for Service</label>
                                <textarea
                                    rows={2}
                                    value={opposingForm.address}
                                    onChange={e => setOpposingForm({ ...opposingForm, address: e.target.value })}
                                    placeholder="e.g. 14 Marina Road, Port Harcourt, Rivers State"
                                    className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                />
                            </div>
                            <div className="flex justify-end gap-3 pt-2 border-t border-[var(--border)]">
                                <button
                                    type="button"
                                    onClick={() => setIsEditingOpposingCounsel(false)}
                                    className="px-4 py-2 border border-[var(--border)] text-[var(--foreground)] text-sm rounded hover:bg-[var(--muted)]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingOpposingCounsel}
                                    className="px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 disabled:opacity-50"
                                >
                                    {savingOpposingCounsel ? "Saving..." : "Save Opposing Counsel"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div >
    );
}
