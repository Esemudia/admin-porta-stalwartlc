import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { getSession } from "../../auth";
import { fetchMatters, fetchClients, fetchEntities, fetchUsers, createMatter, updateMatter, deleteMatter } from "../../api";
import { COURTS, NIGERIAN_STATES } from "../../data";
import SendClientUpdateModal from "../../components/SendClientUpdateModal";
import MoveMatterClientModal from "../../components/MoveMatterClientModal";

export default function Matters() {
    const session = getSession();
    const isAdmin = session?.role === 'super_admin' || session?.role === 'exec_secretary';
    const isSuperAdmin = session?.role === 'super_admin';
    const isLawyer = session?.role === 'lawyer';

    const [searchTerm, setSearchTerm] = useState("");
    const [stateFilter, setStateFilter] = useState("all");
    const [matterSpace, setMatterSpace] = useState<"all" | "litigation" | "police_investigations" | "commercial_transactions">("all");
    const [casesList, setCasesList] = useState<any[]>([]);
    const [rawMatters, setRawMatters] = useState<any[]>([]);
    const [firmLawyers, setFirmLawyers] = useState<any[]>([]);
    const [clientsList, setClientsList] = useState<any[]>([]);
    const [entitiesList, setEntitiesList] = useState<any[]>([]);
    const [isAdding, setIsAdding] = useState(false);
    const [updateModalOpen, setUpdateModalOpen] = useState(false);
    const [updateTargetClient, setUpdateTargetClient] = useState<any | null>(null);
    const [updateTargetMatterId, setUpdateTargetMatterId] = useState<string>("");
    const [moveClientTarget, setMoveClientTarget] = useState<any | null>(null);
    const [deleteMatterTarget, setDeleteMatterTarget] = useState<any | null>(null);
    const [deletingMatter, setDeletingMatter] = useState(false);
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const [newMatter, setNewMatter] = useState({
        title: "",
        clientId: "",
        entityId: "",
        attorney: "",
        matterType: "Litigation",
        court: "Federal High Court",
        state: "Lagos",
        suitNumber: "",
        policeStation: "",
        investigatingOfficer: "",
        investigationRef: "",
        transactionRef: "",
        transactionValue: "",
        counterparty: "",
        opposingParty: "",
        opposingCounsel: "",
        opposingCounselFirm: "",
        opposingCounselPhone: "",
        opposingCounselEmail: "",
        opposingCounselAddress: ""
    });

    const isPoliceType = (t?: string) => (t || "").toLowerCase().includes("police") || (t || "").toLowerCase().includes("investigation");
    const isCommercialTxType = (t?: string) => (t || "").toLowerCase().includes("commercial transaction");

    useEffect(() => {
        async function loadData() {
            try {
                const [m, c, u, ents] = await Promise.all([fetchMatters(), fetchClients(), fetchUsers(), fetchEntities().catch(() => [])]);
                const entitiesArr = Array.isArray(ents) ? ents : [];
                setEntitiesList(entitiesArr);

                // Defense-in-depth: if lawyer, ensure only assigned matters are displayed
                let scopedMatters = m;
                if (isLawyer) {
                    const currentUserId = session?.userId;
                    const currentUserEmail = (session?.email || '').toLowerCase();
                    const currentUserName = (session?.name || '').toLowerCase();
                    const matchedUser = u.find((user: any) =>
                        (currentUserId && (user._id === currentUserId || user.id === currentUserId)) ||
                        (user.email && user.email.toLowerCase() === currentUserEmail) ||
                        (user.firstName && currentUserName.includes(user.firstName.toLowerCase()))
                    );
                    const lawyerId = matchedUser?._id || currentUserId;
                    scopedMatters = m.filter((doc: any) => {
                        if (!lawyerId) return true; // If backend already filtered
                        const assignedIds = (doc.assignedLawyerIds || []).map((id: any) => id?.toString ? id.toString() : String(id));
                        const partnerId = doc.assignedPartnerId?.toString ? doc.assignedPartnerId.toString() : String(doc.assignedPartnerId);
                        return assignedIds.includes(lawyerId.toString()) || partnerId === lawyerId.toString();
                    });
                }

                const formattedMatters = scopedMatters.map((doc: any) => ({
                    id: doc._id,
                    clientId: doc.clientId,
                    caseNumber: doc.matterNumber || "SLC/2026/00XX",
                    suitNumber: doc.suitNumber || doc.court?.suitNumber || doc.court?.caseNumber || "",
                    court: doc.courtName || doc.court?.name || "",
                    state: doc.state || doc.court?.location || "",
                    matterType: doc.matterType || "Litigation",
                    policeStation: doc.policeStation || "",
                    investigatingOfficer: doc.investigatingOfficer || "",
                    investigationRef: doc.investigationRef || "",
                    transactionRef: doc.transactionRef || "",
                    transactionValue: doc.transactionValue || "",
                    counterparty: doc.counterparty || "",
                    title: doc.title,
                    clientName: (() => {
                        const cl = c.find((client: any) => client._id === doc.clientId);
                        if (!cl) return "Unknown Client";
                        return cl.companyName || `${cl.firstName || ""} ${cl.lastName || ""}`.trim() || "Unknown Client";
                    })(),
                    attorney: u.find((user: any) => doc.assignedLawyerIds?.includes(user._id))?.firstName || "Unassigned",
                    status: doc.status || "active",
                    nextHearing: 'Pending...'
                }));
                setCasesList(formattedMatters);
                setRawMatters(scopedMatters);
                setClientsList(c);
                const lawyers = u.filter((s: any) => s.role === 'lawyer');
                setFirmLawyers(lawyers);
                if (lawyers.length > 0) setNewMatter(prev => ({ ...prev, attorney: lawyers[0]._id }));
                if (c.length > 0) {
                    const firstCid = c[0]._id;
                    const firstEnt = entitiesArr.find((e: any) => String(e.clientId) === String(firstCid));
                    setNewMatter(prev => ({ ...prev, clientId: firstCid, entityId: firstEnt?._id || "" }));
                }
            } catch (err) {
                console.error("Failed loading data", err);
            } finally {
                setLoading(false);
            }
        }
        loadData();
    }, [isLawyer, session?.userId, session?.email, session?.name]);

    const handleOpenNewMatter = () => {
        const defaultType =
            matterSpace === "police_investigations"
                ? "Police Investigations"
                : matterSpace === "commercial_transactions"
                  ? "Commercial Transactions"
                  : "Litigation";
        setNewMatter(prev => ({
            ...prev,
            title: "",
            matterType: defaultType,
            suitNumber: "",
            policeStation: "",
            investigatingOfficer: "",
            investigationRef: "",
            transactionRef: "",
            transactionValue: "",
            counterparty: "",
            opposingParty: "",
            opposingCounsel: "",
            opposingCounselFirm: "",
            opposingCounselPhone: "",
            opposingCounselEmail: "",
            opposingCounselAddress: ""
        }));
        setIsAdding(true);
    };

    const handleAddMatter = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const policeMode = isPoliceType(newMatter.matterType);
            const commercialMode = isCommercialTxType(newMatter.matterType);
            const prefix = policeMode ? "SLC/PI/2026" : commercialMode ? "SLC/CT/2026" : "SLC/2026";
            await createMatter({
                title: newMatter.title,
                clientId: newMatter.clientId,
                entityId: newMatter.entityId || undefined,
                matterNumber: `${prefix}/00${casesList.length + 50}`,
                matterType: newMatter.matterType,
                state: newMatter.state,
                ...(policeMode
                    ? {
                          policeStation: newMatter.policeStation.trim() || undefined,
                          investigatingOfficer: newMatter.investigatingOfficer.trim() || undefined,
                          investigationRef: newMatter.investigationRef.trim() || undefined,
                          court: { location: newMatter.state },
                      }
                    : commercialMode
                      ? {
                            transactionRef: newMatter.transactionRef.trim() || undefined,
                            transactionValue: newMatter.transactionValue.trim() || undefined,
                            counterparty: newMatter.counterparty.trim() || undefined,
                            court: { location: newMatter.state },
                        }
                      : {
                            suitNumber: newMatter.suitNumber,
                            courtName: newMatter.court,
                            court: {
                                name: newMatter.court,
                                location: newMatter.state,
                                suitNumber: newMatter.suitNumber,
                                caseNumber: newMatter.suitNumber,
                            },
                        }),
                ...(newMatter.opposingParty.trim() ? { opposingParty: newMatter.opposingParty.trim() } : {}),
                ...(newMatter.opposingCounsel.trim() || newMatter.opposingCounselFirm.trim() || newMatter.opposingCounselPhone.trim() || newMatter.opposingCounselEmail.trim() || newMatter.opposingCounselAddress.trim()
                    ? {
                          opposingCounsel: newMatter.opposingCounsel.trim(),
                          opposingCounselDetails: {
                              name: newMatter.opposingCounsel.trim(),
                              firm: newMatter.opposingCounselFirm.trim(),
                              phone: newMatter.opposingCounselPhone.trim(),
                              email: newMatter.opposingCounselEmail.trim(),
                              address: newMatter.opposingCounselAddress.trim(),
                          },
                      }
                    : {}),
                assignedLawyerIds: [newMatter.attorney].filter(Boolean)
            });
            window.location.reload(); // Quick refresh to pull joined data
        } catch (e) {
            console.error(e);
        }
    };

    const handleRevoke = async (id: string) => {
        try {
            await updateMatter(id, { assignedLawyerIds: [] });
            setCasesList(prev => prev.map(c => c.id === id ? { ...c, attorney: "Unassigned" } : c));
        } catch (e) {
            console.error("Failed to revoke", e);
        }
    };

    const handleAssign = async (id: string, lawyerId: string, lawyerName: string) => {
        try {
            await updateMatter(id, { assignedLawyerIds: [lawyerId] });
            setCasesList(prev => prev.map(c => c.id === id ? { ...c, attorney: lawyerName } : c));
        } catch (e) {
            console.error("Failed to assign", e);
        }
    };

    const handleConfirmDeleteMatter = async () => {
        if (!deleteMatterTarget || !isSuperAdmin) return;
        const targetId = (deleteMatterTarget._id || deleteMatterTarget.id || "").toString();
        setDeletingMatter(true);
        try {
            const res = await deleteMatter(targetId);
            setCasesList(prev => prev.filter(c => (c._id || c.id)?.toString() !== targetId));
            setRawMatters(prev => prev.filter(m => (m._id || m.id)?.toString() !== targetId));
            setDeleteMatterTarget(null);
            setToastMsg(res?.message || `Case "${deleteMatterTarget.title}" permanently deleted.`);
            setTimeout(() => setToastMsg(null), 6000);
        } catch (err: any) {
            alert(err.message || "Failed to delete case.");
        } finally {
            setDeletingMatter(false);
        }
    };

    const handleArchive = async (id: string, status: string) => {
        try {
            await updateMatter(id, { status });
            setCasesList(prev => prev.map(c => c.id === id ? { ...c, status } : c));
        } catch (e) {
            console.error("Failed to update status", e);
        }
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <h1 className="font-serif text-3xl font-semibold text-[var(--foreground)]">Matters</h1>
                        {isLawyer && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/30">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                Assigned Cases Only ({casesList.length})
                            </span>
                        )}
                    </div>
                    <p className="text-sm text-[var(--muted-foreground)] mt-1">
                        {isLawyer
                            ? "View and manage only the legal matters assigned directly to you."
                            : "Manage active, pending, and closed legal workspaces across the entire firm."}
                    </p>
                </div>
                {isAdmin && (
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            onClick={() => {
                                setUpdateTargetClient(null);
                                setUpdateTargetMatterId("");
                                setUpdateModalOpen(true);
                            }}
                            className="px-4 py-2 border border-[var(--primary)] text-[var(--primary)] bg-[var(--card)] text-sm font-medium rounded shadow-sm hover:bg-[var(--primary)] hover:text-white transition-all flex items-center gap-1.5"
                        >
                            <span>📨</span> Send Update
                        </button>
                        <button
                            onClick={handleOpenNewMatter}
                            className="px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 transition-all"
                        >
                            + {matterSpace === "police_investigations" ? "New Police Investigation" : matterSpace === "commercial_transactions" ? "New Commercial Transaction" : "New Matter"}
                        </button>
                    </div>
                )}
            </div>

            {toastMsg && (
                <div className="p-3.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-medium flex items-center justify-between gap-2">
                    <span>✓ {toastMsg}</span>
                    <button onClick={() => setToastMsg(null)} className="text-xs underline">Dismiss</button>
                </div>
            )}

            {/* Super Admin Case Delete Confirmation Modal */}
            {isSuperAdmin && deleteMatterTarget && (
                <div
                    className="fixed inset-0 bg-black/60 z-[210] flex items-center justify-center p-4 backdrop-blur-sm"
                    onClick={() => !deletingMatter && setDeleteMatterTarget(null)}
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
                            <strong className="text-[var(--foreground)]">{deleteMatterTarget.title}</strong>{" "}
                            ({deleteMatterTarget.caseNumber || deleteMatterTarget.matterNumber})? This action cannot be undone.
                        </p>
                        <div className="flex justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
                            <button
                                type="button"
                                disabled={deletingMatter}
                                onClick={() => setDeleteMatterTarget(null)}
                                className="px-4 py-2 border border-[var(--border)] text-xs font-medium rounded hover:bg-[var(--muted)] text-[var(--foreground)]"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deletingMatter}
                                onClick={handleConfirmDeleteMatter}
                                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded shadow-sm disabled:opacity-50"
                            >
                                {deletingMatter ? "Deleting..." : "Yes, Delete Case"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Move Matter to Another Client Modal */}
            {moveClientTarget && (
                <MoveMatterClientModal
                    matter={{
                        id: (moveClientTarget._id || moveClientTarget.id || "").toString(),
                        title: moveClientTarget.title,
                        matterNumber: moveClientTarget.caseNumber || moveClientTarget.matterNumber,
                        clientId: (moveClientTarget.clientId?._id || moveClientTarget.clientId || "").toString(),
                        clientName: moveClientTarget.clientName,
                    }}
                    clients={clientsList}
                    onClose={() => setMoveClientTarget(null)}
                    onMoved={(res) => {
                        const targetId = (moveClientTarget._id || moveClientTarget.id || "").toString();
                        setCasesList(prev =>
                            prev.map(item =>
                                (item._id || item.id)?.toString() === targetId
                                    ? { ...item, clientId: res.newClientId, clientName: res.newClientName }
                                    : item,
                            ),
                        );
                        setRawMatters(prev =>
                            prev.map(item =>
                                (item._id || item.id)?.toString() === targetId
                                    ? { ...item, clientId: res.newClientId }
                                    : item,
                            ),
                        );
                        setToastMsg(res.message);
                        setTimeout(() => setToastMsg(null), 6000);
                    }}
                />
            )}

            {/* Send Client Update (Message + Email) Modal */}
            {updateModalOpen && (
                <SendClientUpdateModal
                    clients={clientsList}
                    initialClient={updateTargetClient}
                    initialMatters={rawMatters}
                    initialMatterId={updateTargetMatterId}
                    onClose={() => {
                        setUpdateModalOpen(false);
                        setUpdateTargetClient(null);
                        setUpdateTargetMatterId("");
                    }}
                    onSent={(res) => {
                        setToastMsg(res.message);
                        setTimeout(() => setToastMsg(null), 6000);
                    }}
                />
            )}

            {/* Dedicated Matter Spaces: All | Litigation & General | Police Investigations | Commercial Transactions */}
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-3">
                {[
                    {
                        id: "all" as const,
                        label: "All Matters",
                        icon: "📁",
                        count: casesList.length,
                        activeCls: "bg-[var(--primary)] text-white shadow-sm",
                    },
                    {
                        id: "litigation" as const,
                        label: "Litigation & General",
                        icon: "⚖️",
                        count: casesList.filter(c => !isPoliceType(c.matterType) && !isCommercialTxType(c.matterType)).length,
                        activeCls: "bg-indigo-600 text-white shadow-sm",
                    },
                    {
                        id: "police_investigations" as const,
                        label: "Police Investigations",
                        icon: "🚔",
                        count: casesList.filter(c => isPoliceType(c.matterType)).length,
                        activeCls: "bg-amber-600 text-white shadow-sm",
                    },
                    {
                        id: "commercial_transactions" as const,
                        label: "Commercial Transactions",
                        icon: "🤝",
                        count: casesList.filter(c => isCommercialTxType(c.matterType)).length,
                        activeCls: "bg-emerald-600 text-white shadow-sm",
                    },
                ].map(tab => (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => setMatterSpace(tab.id)}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 border ${
                            matterSpace === tab.id
                                ? `${tab.activeCls} border-transparent`
                                : "bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]"
                        }`}
                    >
                        <span>{tab.icon}</span>
                        <span>{tab.label}</span>
                        <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                                matterSpace === tab.id ? "bg-white/20 text-white" : "bg-[var(--muted)] text-[var(--foreground)]"
                            }`}
                        >
                            {tab.count}
                        </span>
                    </button>
                ))}
            </div>

            {isAdding && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-[var(--card)] w-full max-w-lg rounded-lg shadow-xl p-6 border border-[var(--border)] max-h-[90vh] overflow-y-auto">
                        <h2 className="text-xl font-serif font-semibold mb-4 text-[var(--foreground)]">Create Matter</h2>
                        <form onSubmit={handleAddMatter} className="space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Matter Title *</label>
                                <input autoFocus required value={newMatter.title} onChange={e => setNewMatter({ ...newMatter, title: e.target.value })} placeholder="e.g. State v. First Continental Bank" className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Practice Area / Type</label>
                                    <select
                                        value={newMatter.matterType}
                                        onChange={(e) => setNewMatter({ ...newMatter, matterType: e.target.value })}
                                        className="w-full px-3 py-2 border border-[var(--border)] rounded bg-[var(--background)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                    >
                                        <option value="Litigation">Litigation</option>
                                        <option value="Police Investigations">Police Investigations</option>
                                        <option value="Commercial Transactions">Commercial Transactions</option>
                                        <option value="Civil Litigation">Civil Litigation</option>
                                        <option value="Commercial Litigation">Commercial Litigation</option>
                                        <option value="Business & Corporate">Business & Corporate</option>
                                        <option value="Intellectual Property">Intellectual Property</option>
                                        <option value="Energy & Natural Resources">Energy & Natural Resources</option>
                                        <option value="Admiralty / Maritime">Admiralty / Maritime</option>
                                        <option value="Start-Ups">Start-Ups</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Client Name *</label>
                                    <select
                                        value={newMatter.clientId}
                                        onChange={(e) => {
                                            const cid = e.target.value;
                                            const matching = entitiesList.filter((ent: any) => String(ent.clientId) === String(cid));
                                            const primary = matching.find((ent: any) => ent.isPrimary) || matching[0];
                                            setNewMatter({ ...newMatter, clientId: cid, entityId: primary?._id || "" });
                                        }}
                                        className="w-full px-3 py-2 border border-[var(--border)] rounded bg-[var(--background)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                    >
                                        {clientsList.map((c: any) => (
                                            <option key={c._id} value={c._id}>{c.companyName || `${c.firstName || ''} ${c.lastName || ''}`.trim()}</option>
                                        ))}
                                    </select>
                                </div>
                                {entitiesList.some((ent: any) => String(ent.clientId) === String(newMatter.clientId)) && (
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
                                            Target Subsidiary / Entity (Optional)
                                        </label>
                                        <select
                                            value={newMatter.entityId}
                                            onChange={(e) => setNewMatter({ ...newMatter, entityId: e.target.value })}
                                            className="w-full px-3 py-2 border border-[var(--border)] rounded bg-[var(--background)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                        >
                                            <option value="">All / Group Level</option>
                                            {entitiesList
                                                .filter((ent: any) => String(ent.clientId) === String(newMatter.clientId))
                                                .map((ent: any) => (
                                                    <option key={ent._id} value={ent._id}>
                                                        {ent.name} {ent.entityType ? `(${ent.entityType})` : ""}{ent.rcNumber ? ` — RC: ${ent.rcNumber}` : ""}
                                                    </option>
                                                ))}
                                        </select>
                                    </div>
                                )}
                            </div>

                            {isPoliceType(newMatter.matterType) ? (
                                <div className="p-3 bg-amber-500/10 rounded-lg border border-amber-500/30 space-y-3">
                                    <div className="text-xs font-semibold text-[var(--foreground)] flex items-center gap-1.5">
                                        <span>🚔</span> Police Investigation Details
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Police Station / Command *</label>
                                            <input
                                                required
                                                value={newMatter.policeStation}
                                                onChange={e => setNewMatter({ ...newMatter, policeStation: e.target.value })}
                                                placeholder="e.g. SCID Panti / Force CID"
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Investigating Officer (IPO)</label>
                                            <input
                                                value={newMatter.investigatingOfficer}
                                                onChange={e => setNewMatter({ ...newMatter, investigatingOfficer: e.target.value })}
                                                placeholder="e.g. Insp. Musa Ibrahim"
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Case / CR Reference No.</label>
                                            <input
                                                value={newMatter.investigationRef}
                                                onChange={e => setNewMatter({ ...newMatter, investigationRef: e.target.value })}
                                                placeholder="e.g. CR/2026/041"
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-xs font-mono outline-none focus:border-[var(--primary)]"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">State / Jurisdiction *</label>
                                            <select
                                                required
                                                value={newMatter.state}
                                                onChange={(e) => setNewMatter({ ...newMatter, state: e.target.value })}
                                                className="w-full px-3 py-2 border border-[var(--border)] rounded bg-[var(--background)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                            >
                                                <option value="">Select State...</option>
                                                {NIGERIAN_STATES.map(st => (
                                                    <option key={st} value={st}>{st}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            ) : isCommercialTxType(newMatter.matterType) ? (
                                <div className="p-3 bg-emerald-500/10 rounded-lg border border-emerald-500/30 space-y-3">
                                    <div className="text-xs font-semibold text-[var(--foreground)] flex items-center gap-1.5">
                                        <span>🤝</span> Commercial Transaction Details
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Counterparty / Contracting Party *</label>
                                            <input
                                                required
                                                value={newMatter.counterparty}
                                                onChange={e => setNewMatter({ ...newMatter, counterparty: e.target.value })}
                                                placeholder="e.g. Zenith Energy Holdings Ltd"
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Transaction / Deal Ref</label>
                                            <input
                                                value={newMatter.transactionRef}
                                                onChange={e => setNewMatter({ ...newMatter, transactionRef: e.target.value })}
                                                placeholder="e.g. TXN/SPA/2026/018"
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-xs font-mono outline-none focus:border-[var(--primary)]"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Estimated Deal Value (Optional)</label>
                                            <input
                                                value={newMatter.transactionValue}
                                                onChange={e => setNewMatter({ ...newMatter, transactionValue: e.target.value })}
                                                placeholder="e.g. ₦250,000,000"
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">State / Jurisdiction *</label>
                                            <select
                                                required
                                                value={newMatter.state}
                                                onChange={(e) => setNewMatter({ ...newMatter, state: e.target.value })}
                                                className="w-full px-3 py-2 border border-[var(--border)] rounded bg-[var(--background)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                            >
                                                <option value="">Select State...</option>
                                                {NIGERIAN_STATES.map(st => (
                                                    <option key={st} value={st}>{st}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="p-3 bg-[var(--muted)]/40 rounded-lg border border-[var(--border)] space-y-3">
                                    <div className="text-xs font-semibold text-[var(--foreground)] flex items-center gap-1.5">
                                        <span>⚖️</span> Litigation & Court Details
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
                                                Suit Number {newMatter.matterType.toLowerCase().includes('litigation') ? '*' : ''}
                                            </label>
                                            <input
                                                required={newMatter.matterType.toLowerCase().includes('litigation')}
                                                value={newMatter.suitNumber}
                                                onChange={e => setNewMatter({ ...newMatter, suitNumber: e.target.value })}
                                                placeholder="e.g. FHC/L/CS/123/2026"
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] font-mono text-xs"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">The Court</label>
                                            <select
                                                value={newMatter.court}
                                                onChange={(e) => setNewMatter({ ...newMatter, court: e.target.value })}
                                                className="w-full px-3 py-2 border border-[var(--border)] rounded bg-[var(--background)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                            >
                                                {COURTS.map(c => (
                                                    <option key={c} value={c}>{c}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">State / Jurisdiction *</label>
                                        <select
                                            required
                                            value={newMatter.state}
                                            onChange={(e) => setNewMatter({ ...newMatter, state: e.target.value })}
                                            className="w-full px-3 py-2 border border-[var(--border)] rounded bg-[var(--background)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                        >
                                            <option value="">Select State...</option>
                                            {NIGERIAN_STATES.map(st => (
                                                <option key={st} value={st}>{st}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            )}

                            {/* Optional Opposing Party & Counsel Details */}
                            <div className="p-3 bg-[var(--muted)]/30 rounded-lg border border-[var(--border)] space-y-3">
                                <div className="text-xs font-semibold text-[var(--foreground)] flex items-center gap-1.5">
                                    <span>⚖️</span> Opposing Party &amp; Counsel (Optional)
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Opposing Party</label>
                                        <input
                                            value={newMatter.opposingParty}
                                            onChange={e => setNewMatter({ ...newMatter, opposingParty: e.target.value })}
                                            placeholder="e.g. First Continental Bank"
                                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Opposing Counsel Name</label>
                                        <input
                                            value={newMatter.opposingCounsel}
                                            onChange={e => setNewMatter({ ...newMatter, opposingCounsel: e.target.value })}
                                            placeholder="e.g. Chief A. O. Adeyemi, SAN"
                                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Law Firm / Chambers</label>
                                        <input
                                            value={newMatter.opposingCounselFirm}
                                            onChange={e => setNewMatter({ ...newMatter, opposingCounselFirm: e.target.value })}
                                            placeholder="e.g. Adeyemi & Co. Chambers"
                                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Counsel Phone / Email</label>
                                        <div className="grid grid-cols-2 gap-2">
                                            <input
                                                value={newMatter.opposingCounselPhone}
                                                onChange={e => setNewMatter({ ...newMatter, opposingCounselPhone: e.target.value })}
                                                placeholder="Phone"
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-2.5 py-2 text-xs outline-none focus:border-[var(--primary)]"
                                            />
                                            <input
                                                type="email"
                                                value={newMatter.opposingCounselEmail}
                                                onChange={e => setNewMatter({ ...newMatter, opposingCounselEmail: e.target.value })}
                                                placeholder="Email"
                                                className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-2.5 py-2 text-xs outline-none focus:border-[var(--primary)]"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {isAdmin && (
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Assign Lawyer</label>
                                    <select
                                        value={newMatter.attorney}
                                        onChange={(e) => setNewMatter({ ...newMatter, attorney: e.target.value })}
                                        className="w-full px-3 py-2 border border-[var(--border)] rounded bg-[var(--background)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                    >
                                        {firmLawyers.map((l: any) => (
                                            <option key={l._id} value={l._id}>{l.firstName} {l.lastName}</option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            <div className="flex justify-end gap-3 pt-4">
                                <button type="button" onClick={() => setIsAdding(false)} className="px-4 py-2 border border-[var(--border)] text-sm rounded hover:bg-[var(--muted)]">Cancel</button>
                                <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-sm rounded hover:brightness-110">Save Matter</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 mb-6">
                <div className="flex-1 relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] opacity-70">🔍</span>
                    <input
                        type="text"
                        placeholder="Search matters by ID, Suit Number, Court, State, title, or client..."
                        className="w-full bg-[var(--card)] border border-[var(--border)] rounded-md pl-10 pr-4 py-2 text-sm outline-none focus:border-[var(--primary)] transition-colors"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
                <select
                    value={stateFilter}
                    onChange={e => setStateFilter(e.target.value)}
                    className="sm:w-52 bg-[var(--card)] border border-[var(--border)] rounded-md px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                >
                    <option value="all">📍 All States</option>
                    {NIGERIAN_STATES.map(st => (
                        <option key={st} value={st}>{st}</option>
                    ))}
                </select>
            </div>

            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm overflow-hidden">
                <div className="grid grid-cols-7 text-xs font-medium uppercase tracking-wider text-[var(--muted-foreground)] bg-[var(--muted)]/50 p-4 border-b border-[var(--border)]">
                    <div className="col-span-2">Matter</div>
                    <div className="col-span-1">Client</div>
                    <div className="col-span-1">Lawyer</div>
                    <div className="col-span-1">Status</div>
                    <div className="col-span-1">Next Deadline</div>
                    <div className="text-right">Actions</div>
                </div>

                {loading ? (
                    <div className="p-12 text-center text-sm text-[var(--muted-foreground)]">
                        Loading matter workspaces...
                    </div>
                ) : casesList.length === 0 ? (
                    <div className="p-12 text-center text-sm text-[var(--muted-foreground)]">
                        {isLawyer
                            ? "No cases are currently assigned to your attorney profile. Please contact the Managing Partner for matter allocation."
                            : "No matters registered in the practice directory."}
                    </div>
                ) : (
                    casesList
                        .filter((c: any) => {
                            if (matterSpace === "police_investigations" && !isPoliceType(c.matterType)) return false;
                            if (matterSpace === "commercial_transactions" && !isCommercialTxType(c.matterType)) return false;
                            if (matterSpace === "litigation" && (isPoliceType(c.matterType) || isCommercialTxType(c.matterType))) return false;
                            if (stateFilter !== "all" && (c.state || "").toLowerCase() !== stateFilter.toLowerCase()) {
                                return false;
                            }
                            const term = searchTerm.toLowerCase();
                            return (c.title || '').toLowerCase().includes(term) ||
                                (c.clientName || '').toLowerCase().includes(term) ||
                                (c.caseNumber || '').toLowerCase().includes(term) ||
                                (c.suitNumber || '').toLowerCase().includes(term) ||
                                (c.court || '').toLowerCase().includes(term) ||
                                (c.state || '').toLowerCase().includes(term) ||
                                (c.matterType || '').toLowerCase().includes(term) ||
                                (c.policeStation || '').toLowerCase().includes(term) ||
                                (c.investigationRef || '').toLowerCase().includes(term) ||
                                (c.transactionRef || '').toLowerCase().includes(term) ||
                                (c.counterparty || '').toLowerCase().includes(term) ||
                                (c.attorney || '').toLowerCase().includes(term);
                        })
                        .map((c: any) => (
                            <div key={c.id} className="grid grid-cols-7 text-sm p-4 border-b border-[var(--border)] items-center hover:bg-[var(--muted)]/30 transition-colors last:border-0 group">
                                <div className="col-span-2 pr-4">
                                    <div className="font-medium text-[var(--foreground)]">{c.title}</div>
                                    <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                        <span className="text-xs font-mono text-[var(--muted-foreground)]">{c.caseNumber}</span>
                                        {c.suitNumber && (
                                            <span className="text-[11px] font-mono font-semibold text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30">
                                                Suit: {c.suitNumber}
                                            </span>
                                        )}
                                        {isPoliceType(c.matterType) && (
                                            <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30">
                                                🚔 Police Investigation{c.policeStation ? ` • ${c.policeStation}` : ""}
                                            </span>
                                        )}
                                        {c.investigationRef && (
                                            <span className="text-[10px] font-mono text-[var(--muted-foreground)] bg-[var(--muted)] px-1.5 py-0.5 rounded border border-[var(--border)]">
                                                Ref: {c.investigationRef}
                                            </span>
                                        )}
                                        {isCommercialTxType(c.matterType) && (
                                            <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/30">
                                                🤝 Commercial Transaction{c.counterparty ? ` • ${c.counterparty}` : ""}
                                            </span>
                                        )}
                                        {c.transactionRef && (
                                            <span className="text-[10px] font-mono text-[var(--muted-foreground)] bg-[var(--muted)] px-1.5 py-0.5 rounded border border-[var(--border)]">
                                                Deal: {c.transactionRef}
                                            </span>
                                        )}
                                        {c.court && !isPoliceType(c.matterType) && !isCommercialTxType(c.matterType) && (
                                            <span className="text-[10px] font-medium text-[var(--muted-foreground)] bg-[var(--muted)] px-1.5 py-0.5 rounded border border-[var(--border)]">
                                                🏛️ {c.court}
                                            </span>
                                        )}
                                        {c.state && (
                                            <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/25">
                                                📍 {c.state}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="col-span-1 min-w-0">
                                    <div className="text-[var(--muted-foreground)] truncate" title={c.clientName}>{c.clientName}</div>
                                    {isAdmin && (
                                        <button
                                            type="button"
                                            onClick={() => setMoveClientTarget(c)}
                                            className="mt-1 text-[10px] text-sky-600 dark:text-sky-400 hover:underline font-medium"
                                            title="Move this matter to a different client"
                                        >
                                            🔄 Move Client
                                        </button>
                                    )}
                                </div>

                                {/* Assign / Revoke block */}
                                <div className="col-span-1">
                                    <div className="text-[var(--muted-foreground)]">{c.attorney}</div>
                                    {isAdmin && (
                                        <div className="mt-1">
                                            {c.attorney !== "Unassigned" ? (
                                                <button onClick={() => handleRevoke(c.id)} className="text-[10px] text-red-500 hover:underline">Revoke Access</button>
                                            ) : (
                                                <select
                                                    onChange={(e) => handleAssign(c.id, e.target.value, e.target.options[e.target.selectedIndex].text)}
                                                    className="text-[10px] bg-transparent border border-[var(--border)] text-[var(--primary)] rounded outline-none p-0.5"
                                                    defaultValue=""
                                                >
                                                    <option value="" disabled>Assign Lawyer</option>
                                                    {firmLawyers.map((l: any) => (
                                                        <option key={l._id} value={l._id}>{l.firstName} {l.lastName}</option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div className="col-span-1">
                                    <span className={`text-xs px-2 py-1 rounded font-mono ${c.status === 'active' ? 'bg-green-100 text-green-700 border-green-200 border' :
                                            c.status === 'archived' ? 'bg-purple-100 text-purple-700 border-purple-200 border font-semibold' :
                                                c.status === 'closed' ? 'bg-gray-100 text-gray-700 border-gray-200 border' :
                                                    'bg-amber-100 text-amber-700 border border-amber-200'
                                        }`}>
                                        {c.status}
                                    </span>
                                </div>
                                <div className="col-span-1 font-mono text-xs text-[var(--muted-foreground)]">
                                    {c.nextHearing || "None"}
                                </div>
                                <div className="text-right gap-1.5 text-xs flex flex-wrap justify-end items-center">
                                    {isAdmin && (
                                        <button
                                            onClick={() => {
                                                const matchedClient = clientsList.find(
                                                    (cl: any) =>
                                                        (cl._id || cl.id)?.toString() ===
                                                        (c.clientId?._id || c.clientId)?.toString(),
                                                ) || null;
                                                setUpdateTargetClient(matchedClient);
                                                setUpdateTargetMatterId((c._id || c.id || "").toString());
                                                setUpdateModalOpen(true);
                                            }}
                                            className="px-2 py-1 border border-[var(--accent)]/60 text-[var(--primary)] dark:text-[var(--accent)] hover:bg-[var(--accent)]/15 rounded transition-colors flex items-center gap-1"
                                            title="Send in-app message and email update to this matter's client"
                                        >
                                            <span>📨</span> Update
                                        </button>
                                    )}
                                    {isAdmin && (
                                        c.status !== 'archived' ? (
                                            <button
                                                onClick={() => handleArchive(c.id, 'archived')}
                                                className="px-2 py-1 border border-purple-300 text-purple-700 hover:bg-purple-50 rounded transition-colors flex items-center gap-1"
                                                title="Archive this matter to Cold Storage"
                                            >
                                                <span>🗄️</span> Archive
                                            </button>
                                        ) : (
                                            <button
                                                onClick={() => handleArchive(c.id, 'active')}
                                                className="px-2 py-1 border border-green-300 text-green-700 hover:bg-green-50 rounded transition-colors flex items-center gap-1"
                                                title="Restore matter back to Active status"
                                            >
                                                <span>↩️</span> Restore
                                            </button>
                                        )
                                    )}
                                    {isSuperAdmin && (
                                        <button
                                            type="button"
                                            onClick={() => setDeleteMatterTarget(c)}
                                            className="px-2 py-1 border border-rose-300 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded transition-colors flex items-center gap-1"
                                            title="Permanently delete this case (Super Admin only)"
                                        >
                                            <span>🗑️</span> Delete
                                        </button>
                                    )}
                                    <Link to={`/internal/matters/${c._id || c.id}`} className="px-3 py-1 border border-[var(--primary)] text-[var(--primary)] rounded font-medium hover:bg-[var(--primary)] hover:text-white transition-colors">
                                        Workspace
                                    </Link>
                                </div>
                            </div>
                        ))
                )}
            </div>
        </div>
    );
}
