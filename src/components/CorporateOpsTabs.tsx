import { useEffect, useState } from "react";
import {
    addRegisterEntry,
    downloadStatutoryRegistersCsv,
    createCorporateEvent,
    verifyCorporateEvent,
    createBoardMeeting,
    updateBoardMeeting,
    downloadBoardPackHtml,
    sendMeetingForESignature,
    convertResolutionToTask,
    convertResolutionToObligation,
    createObligation,
    extendObligation,
    closeObligation,
    advanceObligationWorkflow,
    fetchRegulators,
    createRegulator,
    fetchRegulatoryCorrespondence,
    createRegulatoryCorrespondence,
    createLicence,
    addLicenceCondition,
    recordLicenceRenewal,
    createContract,
    recordContractDefault,
    addContractClause,
    addContractIssue,
    addContractChecklistItem,
    toggleContractChecklistItem,
    createRisk,
    exportComplianceReport,
    fetchRegulatoryUpdates,
    createRegulatoryUpdate,
    verifyAndActivateRule,
} from "../api";

export type CorporateTabKey = "overview" | "governance" | "obligations" | "licences" | "contracts" | "risk";

interface Props {
    activeTab: Exclude<CorporateTabKey, "overview">;
    clientId?: string;
    clientName: string;
    entities: any[];
    obligations: any[];
    meetings: any[];
    registers: any[];
    events: any[];
    licences: any[];
    contracts: any[];
    risks: any[];
    onRefresh: () => Promise<void>;
}

const REGISTER_TYPES = [
    { value: "directors", label: "Directors" },
    { value: "shareholders", label: "Members / Shareholders" },
    { value: "beneficial_owners", label: "Beneficial Owners (PSC)" },
    { value: "secretaries", label: "Company Secretaries" },
    { value: "allotments", label: "Share Allotments" },
    { value: "share_transfers", label: "Share Transfers" },
    { value: "charges", label: "Charges / Security Interests" },
    { value: "directors_interests", label: "Directors' Interests" },
    { value: "committee_membership", label: "Committee Membership" },
    { value: "powers_of_attorney", label: "Powers of Attorney" },
    { value: "authorised_signatories", label: "Authorised Signatories" },
];

export default function CorporateOpsTabs({
    activeTab,
    clientId,
    clientName,
    entities,
    obligations,
    meetings,
    registers,
    events,
    licences,
    contracts,
    risks,
    onRefresh,
}: Props) {
    const defaultEntityId = entities[0]?._id || "";

    const [govSubTab, setGovSubTab] = useState<"registers" | "events" | "boardroom" | "resolutions">("registers");
    const [regForm, setRegForm] = useState({ entityId: defaultEntityId, registerType: "directors", name: "", roleOrCapacity: "", holdingOrShare: "" });
    const [evForm, setEvForm] = useState({ entityId: defaultEntityId, eventType: "Change of Director", title: "", effectiveDate: "" });
    const [meetForm, setMeetForm] = useState({ entityId: defaultEntityId, title: "", meetingType: "Board Meeting", scheduledDate: "", resolutionTitle: "" });
    const [resSearch, setResSearch] = useState("");

    const [obSubTab, setObSubTab] = useState<"obligations" | "correspondence" | "regulators">("obligations");
    const [obForm, setObForm] = useState({ entityId: defaultEntityId, title: "", legalDeadline: "", clause: "", riskRating: "medium" });
    const [obError, setObError] = useState("");
    const [regulators, setRegulators] = useState<any[]>([]);
    const [newRegulator, setNewRegulator] = useState({ name: "", jurisdiction: "Nigeria", sector: "" });
    const [correspondence, setCorrespondence] = useState<any[]>([]);
    const [corrForm, setCorrForm] = useState({ entityId: defaultEntityId, correspondenceType: "query", subject: "", referenceNumber: "", responseDeadline: "" });

    const [licForm, setLicForm] = useState({
        entityId: defaultEntityId,
        instrumentType: "OML",
        title: "",
        referenceNumber: "",
        issuingAuthority: "NUPRC",
        operatorStatus: "operator",
        assetLocation: "",
        expiryDate: "",
        workProgrammeCommitments: "",
        renewalConditions: "",
        reportingRequirements: "",
        changeOfControlConditions: "",
        securityOrInsurance: "",
        fees: "",
    });
    const [showExtendedLic, setShowExtendedLic] = useState(false);
    const [cForm, setCForm] = useState({ entityId: defaultEntityId, title: "", contractReference: "", counterparty: "", transactionPhase: "post_closing" });
    const [rForm, setRForm] = useState({ entityId: defaultEntityId, title: "", likelihood: 3, impact: 4, dataConfidence: "verified" });
    const [intelUpdates, setIntelUpdates] = useState<any[]>([]);
    const [intelForm, setIntelForm] = useState({ title: "", authority: "CAC / NUPRC", jurisdiction: "Nigeria", summary: "" });

    useEffect(() => {
        if (activeTab === "obligations") {
            fetchRegulators().then(d => setRegulators(Array.isArray(d) ? d : [])).catch(() => {});
            fetchRegulatoryCorrespondence(undefined, clientId).then(d => setCorrespondence(Array.isArray(d) ? d : [])).catch(() => {});
        }
        if (activeTab === "risk") {
            fetchRegulatoryUpdates().then(d => setIntelUpdates(Array.isArray(d) ? d : [])).catch(() => {});
        }
    }, [activeTab, clientId]);

    if (entities.length === 0) {
        return (
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-8 text-center text-sm text-[var(--muted-foreground)]">
                Add at least one corporate entity/subsidiary for {clientName} above to manage {activeTab}.
            </div>
        );
    }

    if (activeTab === "governance") {
        const allResolutions = meetings.flatMap(m =>
            (m.resolutions || []).map((r: any, idx: number) => ({
                meetingId: m._id,
                meetingTitle: m.title,
                scheduledDate: m.scheduledDate,
                entityName: m.entityId?.name || "Entity",
                resIndex: idx,
                ...r,
            }))
        ).filter(r => !resSearch.trim() || String(r.title || "").toLowerCase().includes(resSearch.toLowerCase()));

        return (
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
                    <div>
                        <h3 className="font-serif text-lg font-medium">{clientName} — Corporate Governance &amp; Boardroom</h3>
                        <p className="text-xs text-[var(--muted-foreground)]">Statutory registers, corporate events, board meetings, packs, and resolution register scoped to this company.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {(["registers", "events", "boardroom", "resolutions"] as const).map(t => (
                            <button
                                key={t}
                                type="button"
                                onClick={() => setGovSubTab(t)}
                                className={`px-3 py-1.5 text-xs font-medium rounded capitalize ${govSubTab === t ? "bg-[var(--primary)] text-white" : "border border-[var(--border)] text-[var(--muted-foreground)]"}`}
                            >
                                {t === "registers" ? "Statutory Registers" : t === "events" ? "Corporate Events" : t === "boardroom" ? "Boardroom & Packs" : "Resolutions Register"}
                            </button>
                        ))}
                    </div>
                </div>

                {govSubTab === "registers" && (
                    <div className="space-y-4">
                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={async () => {
                                    const csv = await downloadStatutoryRegistersCsv(undefined, clientId);
                                    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement("a");
                                    a.href = url;
                                    a.download = `${clientName.replace(/\s+/g, "-").toLowerCase()}-statutory-registers.csv`;
                                    a.click();
                                    URL.revokeObjectURL(url);
                                }}
                                className="px-3 py-1.5 border border-[var(--border)] text-xs font-medium rounded hover:bg-[var(--muted)]"
                            >
                                Export Registers (CSV)
                            </button>
                        </div>
                        <form
                            onSubmit={async e => {
                                e.preventDefault();
                                const eid = regForm.entityId || defaultEntityId;
                                if (!eid || !regForm.name) return;
                                await addRegisterEntry(eid, regForm.registerType, {
                                    name: regForm.name,
                                    roleOrCapacity: regForm.roleOrCapacity,
                                    holdingOrShare: regForm.holdingOrShare,
                                    effectiveDate: new Date().toISOString(),
                                });
                                setRegForm(f => ({ ...f, name: "", roleOrCapacity: "", holdingOrShare: "" }));
                                await onRefresh();
                            }}
                            className="grid grid-cols-1 md:grid-cols-6 gap-2.5"
                        >
                            <select value={regForm.entityId || defaultEntityId} onChange={e => setRegForm({ ...regForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                                {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                            </select>
                            <select value={regForm.registerType} onChange={e => setRegForm({ ...regForm, registerType: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                                {REGISTER_TYPES.map(rt => <option key={rt.value} value={rt.value}>{rt.label}</option>)}
                            </select>
                            <input required placeholder="Full Name / Party*" value={regForm.name} onChange={e => setRegForm({ ...regForm, name: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Role / Capacity" value={regForm.roleOrCapacity} onChange={e => setRegForm({ ...regForm, roleOrCapacity: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Shares / % / Ref" value={regForm.holdingOrShare} onChange={e => setRegForm({ ...regForm, holdingOrShare: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Add Entry</button>
                        </form>

                        {registers.length === 0 ? (
                            <p className="text-xs text-[var(--muted-foreground)]">No statutory register entries recorded for {clientName} yet.</p>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {registers.map(reg => (
                                    <div key={reg._id} className="border border-[var(--border)] rounded-lg p-4 space-y-2">
                                        <div className="flex justify-between text-xs font-semibold">
                                            <span className="capitalize">{String(reg.registerType).replace(/_/g, " ")}</span>
                                            <span className="font-mono text-[var(--primary)]">{reg.entityId?.name || "Entity"}</span>
                                        </div>
                                        <div className="divide-y divide-[var(--border)]">
                                            {(reg.entries || []).map((entry: any, i: number) => (
                                                <div key={i} className="py-1.5 text-xs flex justify-between">
                                                    <span>{entry.name} {entry.roleOrCapacity ? `(${entry.roleOrCapacity})` : ""}</span>
                                                    <span className="text-[var(--muted-foreground)]">{entry.holdingOrShare || entry.status}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {govSubTab === "events" && (
                    <div className="space-y-4">
                        <form
                            onSubmit={async e => {
                                e.preventDefault();
                                const eid = evForm.entityId || defaultEntityId;
                                if (!eid || !evForm.title || !evForm.effectiveDate) return;
                                await createCorporateEvent({ ...evForm, entityId: eid });
                                setEvForm(f => ({ ...f, title: "", effectiveDate: "" }));
                                await onRefresh();
                            }}
                            className="grid grid-cols-1 md:grid-cols-5 gap-2.5"
                        >
                            <select value={evForm.entityId || defaultEntityId} onChange={e => setEvForm({ ...evForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                                {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                            </select>
                            <select value={evForm.eventType} onChange={e => setEvForm({ ...evForm, eventType: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                                <option value="Change of Director">Change of Director</option>
                                <option value="Change of Secretary">Change of Secretary</option>
                                <option value="Change of Registered Office">Change of Registered Office</option>
                                <option value="Allotment of Shares">Allotment of Shares</option>
                                <option value="Transfer of Shares">Transfer of Shares</option>
                                <option value="Creation / Discharge of Charge">Creation / Discharge of Charge</option>
                                <option value="Constitutional Amendment">Constitutional Amendment</option>
                            </select>
                            <input required placeholder="Event Title*" value={evForm.title} onChange={e => setEvForm({ ...evForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input required type="date" value={evForm.effectiveDate} onChange={e => setEvForm({ ...evForm, effectiveDate: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Record Event</button>
                        </form>
                        <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded">
                            {events.length === 0 ? (
                                <div className="p-4 text-xs text-[var(--muted-foreground)]">No corporate events recorded for {clientName}.</div>
                            ) : events.map(ev => (
                                <div key={ev._id} className="p-3 flex items-center justify-between text-xs">
                                    <div>
                                        <div className="font-medium">{ev.title}</div>
                                        <div className="text-[var(--muted-foreground)]">{ev.entityId?.name} • {ev.eventType} • {new Date(ev.effectiveDate).toLocaleDateString()}</div>
                                    </div>
                                    {ev.verified ? (
                                        <span className="px-2 py-0.5 rounded bg-green-500/15 text-green-600 font-medium">Verified (Filing, Task &amp; Approval Created)</span>
                                    ) : (
                                        <button type="button" onClick={async () => { await verifyCorporateEvent(ev._id); await onRefresh(); }} className="px-3 py-1 bg-[var(--primary)] text-white rounded">
                                            Verify &amp; Generate Filing
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {govSubTab === "boardroom" && (
                    <div className="space-y-4">
                        <form
                            onSubmit={async e => {
                                e.preventDefault();
                                const eid = meetForm.entityId || defaultEntityId;
                                if (!eid || !meetForm.title || !meetForm.scheduledDate) return;
                                await createBoardMeeting({
                                    entityId: eid,
                                    title: meetForm.title,
                                    meetingType: meetForm.meetingType,
                                    scheduledDate: meetForm.scheduledDate,
                                    resolutions: meetForm.resolutionTitle ? [{ title: meetForm.resolutionTitle, status: "open" }] : [],
                                });
                                setMeetForm(f => ({ ...f, title: "", scheduledDate: "", resolutionTitle: "" }));
                                await onRefresh();
                            }}
                            className="grid grid-cols-1 md:grid-cols-6 gap-2.5"
                        >
                            <select value={meetForm.entityId || defaultEntityId} onChange={e => setMeetForm({ ...meetForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                                {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                            </select>
                            <select value={meetForm.meetingType} onChange={e => setMeetForm({ ...meetForm, meetingType: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                                <option value="Board Meeting">Board Meeting</option>
                                <option value="Committee Meeting">Committee Meeting</option>
                                <option value="AGM">AGM</option>
                                <option value="EGM">EGM</option>
                                <option value="Written / Circular Resolution">Written / Circular Resolution</option>
                            </select>
                            <input required placeholder="Meeting Title*" value={meetForm.title} onChange={e => setMeetForm({ ...meetForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input required type="date" value={meetForm.scheduledDate} onChange={e => setMeetForm({ ...meetForm, scheduledDate: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Resolution (Optional)" value={meetForm.resolutionTitle} onChange={e => setMeetForm({ ...meetForm, resolutionTitle: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Schedule</button>
                        </form>
                        <div className="space-y-3">
                            {meetings.length === 0 ? (
                                <p className="text-xs text-[var(--muted-foreground)]">No board meetings recorded for {clientName}.</p>
                            ) : meetings.map(m => (
                                <div key={m._id} className="border border-[var(--border)] rounded-lg p-4 space-y-2 text-xs">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <div className="font-semibold text-sm">{m.title} ({m.meetingType})</div>
                                            <div className="text-[var(--muted-foreground)]">{m.entityId?.name} • {new Date(m.scheduledDate).toLocaleDateString()} • Quorum: {m.quorumRequired} • Minutes: {m.minutesStatus}</div>
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    const html = await downloadBoardPackHtml(m._id);
                                                    const w = window.open("", "_blank");
                                                    if (w) {
                                                        w.document.write(html);
                                                        w.document.close();
                                                    } else {
                                                        const blob = new Blob([html], { type: "text/html" });
                                                        const url = URL.createObjectURL(blob);
                                                        const a = document.createElement("a");
                                                        a.href = url;
                                                        a.download = `board-pack-${m._id}.html`;
                                                        a.click();
                                                        URL.revokeObjectURL(url);
                                                    }
                                                }}
                                                className="px-2.5 py-1 border border-[var(--border)] rounded hover:bg-[var(--muted)]"
                                            >
                                                Print / PDF Board Pack
                                            </button>
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    const nextStatus = m.eSignatureStatus === "sent" ? "signed" : "sent";
                                                    const execUrl = nextStatus === "signed" ? window.prompt("Executed Minutes Ref/URL (optional):") || undefined : undefined;
                                                    await sendMeetingForESignature(m._id, { status: nextStatus, executedMinutesUrl: execUrl });
                                                    await onRefresh();
                                                }}
                                                className="px-2.5 py-1 border border-[var(--border)] rounded hover:bg-[var(--muted)]"
                                            >
                                                E-Sign: {m.eSignatureStatus || "pending"}
                                            </button>
                                            {m.minutesStatus !== "locked" && (
                                                <button type="button" onClick={async () => { await updateBoardMeeting(m._id, { minutesStatus: "locked" }); await onRefresh(); }} className="px-2.5 py-1 border border-[var(--border)] rounded">
                                                    Lock Minutes
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    {(m.resolutions || []).map((r: any, idx: number) => (
                                        <div key={idx} className="flex flex-wrap items-center justify-between gap-2 bg-[var(--muted)]/30 p-2 rounded">
                                            <span>{r.title}</span>
                                            <div className="flex gap-3">
                                                {r.generatedTaskId ? (
                                                    <span className="text-green-600 font-medium">Task Assigned</span>
                                                ) : (
                                                    <button type="button" onClick={async () => { await convertResolutionToTask(m._id, idx); await onRefresh(); }} className="text-[var(--primary)] hover:underline">
                                                        → Task
                                                    </button>
                                                )}
                                                {r.generatedObligationId ? (
                                                    <span className="text-green-600 font-medium">Obligation Linked</span>
                                                ) : (
                                                    <button type="button" onClick={async () => { await convertResolutionToObligation(m._id, idx); await onRefresh(); }} className="text-[var(--primary)] hover:underline">
                                                        → Obligation
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {govSubTab === "resolutions" && (
                    <div className="space-y-3">
                        <input
                            placeholder="Search resolutions across meetings..."
                            value={resSearch}
                            onChange={e => setResSearch(e.target.value)}
                            className="w-full px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]"
                        />
                        <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded">
                            {allResolutions.length === 0 ? (
                                <div className="p-4 text-xs text-[var(--muted-foreground)]">No matching resolutions found.</div>
                            ) : allResolutions.map((r, i) => (
                                <div key={i} className="p-3 flex justify-between text-xs">
                                    <div>
                                        <div className="font-medium">{r.title}</div>
                                        <div className="text-[var(--muted-foreground)]">{r.entityName} • {r.meetingTitle} ({new Date(r.scheduledDate).toLocaleDateString()})</div>
                                    </div>
                                    <span className="uppercase font-bold text-[var(--primary)]">{r.status}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        );
    }

    if (activeTab === "obligations") {
        return (
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
                    <div>
                        <h3 className="font-serif text-lg font-medium">{clientName} — Compliance Obligations &amp; Correspondence</h3>
                        <p className="text-xs text-[var(--muted-foreground)]">Workflow stages, filings, regulatory notices, and configurable regulators.</p>
                    </div>
                    <div className="flex gap-2">
                        {(["obligations", "correspondence", "regulators"] as const).map(t => (
                            <button key={t} type="button" onClick={() => setObSubTab(t)} className={`px-3 py-1.5 text-xs font-medium rounded capitalize ${obSubTab === t ? "bg-[var(--primary)] text-white" : "border border-[var(--border)] text-[var(--muted-foreground)]"}`}>
                                {t}
                            </button>
                        ))}
                    </div>
                </div>

                {obError && <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-xs text-red-500">{obError}</div>}

                {obSubTab === "obligations" && (
                    <div className="space-y-4">
                        <form
                            onSubmit={async e => {
                                e.preventDefault();
                                setObError("");
                                const eid = obForm.entityId || defaultEntityId;
                                await createObligation({ ...obForm, entityId: eid, sourceType: "statute" });
                                setObForm(f => ({ ...f, title: "", legalDeadline: "", clause: "" }));
                                await onRefresh();
                            }}
                            className="grid grid-cols-1 md:grid-cols-6 gap-2.5"
                        >
                            <select value={obForm.entityId || defaultEntityId} onChange={e => setObForm({ ...obForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                                {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                            </select>
                            <input required placeholder="Obligation Title*" value={obForm.title} onChange={e => setObForm({ ...obForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Clause / Basis" value={obForm.clause} onChange={e => setObForm({ ...obForm, clause: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <select value={obForm.riskRating} onChange={e => setObForm({ ...obForm, riskRating: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                                <option value="low">Low Risk</option>
                                <option value="medium">Medium Risk</option>
                                <option value="high">High Risk</option>
                                <option value="critical">Critical Risk</option>
                            </select>
                            <input required type="date" value={obForm.legalDeadline} onChange={e => setObForm({ ...obForm, legalDeadline: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Add Obligation</button>
                        </form>

                        <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded">
                            {obligations.length === 0 ? (
                                <div className="p-4 text-xs text-[var(--muted-foreground)]">No compliance obligations recorded for {clientName}.</div>
                            ) : obligations.map(ob => (
                                <div key={ob._id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div>
                                        <div className="font-medium text-sm">{ob.title}</div>
                                        <div className="text-[var(--muted-foreground)]">
                                            {ob.entityId?.name} • Due {new Date(ob.legalDeadline).toLocaleDateString()} • Stage: <strong>{ob.workflowStage || "identified"}</strong>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {ob.status !== "completed" && (
                                            <select
                                                value={ob.workflowStage || "identified"}
                                                onChange={async e => {
                                                    await advanceObligationWorkflow(ob._id, e.target.value);
                                                    await onRefresh();
                                                }}
                                                className="px-2 py-1 border border-[var(--border)] rounded bg-[var(--background)] text-xs"
                                            >
                                                <option value="identified">Identified</option>
                                                <option value="assigned">Assigned</option>
                                                <option value="preparation">Preparation</option>
                                                <option value="review">Review</option>
                                                <option value="approval">Approval</option>
                                                <option value="submission">Submission</option>
                                                <option value="acknowledgement">Acknowledgement</option>
                                                <option value="verification">Verification</option>
                                                <option value="returned_for_correction">Returned for Correction</option>
                                                <option value="deferred">Deferred</option>
                                            </select>
                                        )}
                                        <span className="uppercase font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-600">{ob.status}</span>
                                        {ob.status !== "completed" && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={async () => {
                                                        const ref = window.prompt("Filing Reference / Receipt No.:", ob.filingDetails?.filingReference || "");
                                                        const fees = window.prompt("Fees Paid (optional):", ob.filingDetails?.feesPaid || "");
                                                        const resp = window.prompt("Regulator Response / Status:", ob.filingDetails?.regulatorResponse || "");
                                                        if (ref !== null) {
                                                            await advanceObligationWorkflow(ob._id, ob.workflowStage || "submission", {
                                                                submissionDate: new Date().toISOString(),
                                                                filingReference: ref,
                                                                feesPaid: fees || undefined,
                                                                regulatorResponse: resp || undefined,
                                                            });
                                                            await onRefresh();
                                                        }
                                                    }}
                                                    className="px-2 py-1 border border-[var(--border)] rounded"
                                                >
                                                    Filing Details
                                                </button>
                                                <button type="button" onClick={async () => { const d = window.prompt("New deadline (YYYY-MM-DD):"); const r = window.prompt("Reason:"); if (d && r) { await extendObligation(ob._id, d, r); await onRefresh(); } }} className="px-2 py-1 border border-[var(--border)] rounded">Extend</button>
                                                <button type="button" onClick={async () => { const doc = window.prompt("Evidence Document ID / Ref:"); if (!doc) return; try { await closeObligation(ob._id, [doc], "Closed with evidence"); await onRefresh(); } catch (err: any) { setObError(err.message); } }} className="px-2 py-1 bg-[var(--primary)] text-white rounded">Close w/ Evidence</button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {obSubTab === "correspondence" && (
                    <div className="space-y-4">
                        <form
                            onSubmit={async e => {
                                e.preventDefault();
                                const eid = corrForm.entityId || defaultEntityId;
                                await createRegulatoryCorrespondence({ ...corrForm, entityId: eid });
                                setCorrForm(f => ({ ...f, subject: "", referenceNumber: "", responseDeadline: "" }));
                                const d = await fetchRegulatoryCorrespondence(undefined, clientId);
                                setCorrespondence(Array.isArray(d) ? d : []);
                                await onRefresh();
                            }}
                            className="grid grid-cols-1 md:grid-cols-6 gap-2.5"
                        >
                            <select value={corrForm.entityId || defaultEntityId} onChange={e => setCorrForm({ ...corrForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                                {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                            </select>
                            <select value={corrForm.correspondenceType} onChange={e => setCorrForm({ ...corrForm, correspondenceType: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                                <option value="query">Regulatory Query</option>
                                <option value="inspection">Inspection</option>
                                <option value="audit">Audit</option>
                                <option value="information_request">Information Request</option>
                                <option value="deficiency_notice">Deficiency Notice</option>
                                <option value="enforcement_notice">Enforcement Notice</option>
                                <option value="sanction">Sanction</option>
                            </select>
                            <input required placeholder="Subject*" value={corrForm.subject} onChange={e => setCorrForm({ ...corrForm, subject: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Ref No." value={corrForm.referenceNumber} onChange={e => setCorrForm({ ...corrForm, referenceNumber: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input type="date" title="Response Deadline (auto-creates Obligation & Task)" value={corrForm.responseDeadline} onChange={e => setCorrForm({ ...corrForm, responseDeadline: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Log Notice</button>
                        </form>
                        <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded">
                            {correspondence.length === 0 ? (
                                <div className="p-4 text-xs text-[var(--muted-foreground)]">No regulatory correspondence logged for {clientName}.</div>
                            ) : correspondence.map((c: any) => (
                                <div key={c._id} className="p-3 flex justify-between text-xs">
                                    <div>
                                        <div className="font-medium">{c.subject} ({c.correspondenceType})</div>
                                        <div className="text-[var(--muted-foreground)]">{c.entityId?.name} • Ref: {c.referenceNumber || "N/A"}{c.responseDeadline ? ` • Response Due: ${new Date(c.responseDeadline).toLocaleDateString()}` : ""}</div>
                                    </div>
                                    <span className="uppercase font-bold text-[var(--primary)]">{c.status}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {obSubTab === "regulators" && (
                    <div className="space-y-4">
                        <form
                            onSubmit={async e => {
                                e.preventDefault();
                                await createRegulator(newRegulator);
                                setNewRegulator({ name: "", jurisdiction: "Nigeria", sector: "" });
                                const d = await fetchRegulators();
                                setRegulators(Array.isArray(d) ? d : []);
                            }}
                            className="grid grid-cols-1 md:grid-cols-4 gap-2.5"
                        >
                            <input required placeholder="Regulator Name (e.g. NCDMB, NOSDRA)*" value={newRegulator.name} onChange={e => setNewRegulator({ ...newRegulator, name: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Jurisdiction" value={newRegulator.jurisdiction} onChange={e => setNewRegulator({ ...newRegulator, jurisdiction: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Sector" value={newRegulator.sector} onChange={e => setNewRegulator({ ...newRegulator, sector: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Add Regulator</button>
                        </form>
                        <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded">
                            {regulators.map((r: any) => (
                                <div key={r._id} className="p-3 flex justify-between text-xs">
                                    <span className="font-medium">{r.name}</span>
                                    <span className="text-[var(--muted-foreground)]">{r.jurisdiction} • {r.sector || "General"}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        );
    }

    if (activeTab === "licences") {
        return (
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-4">
                <div>
                    <h3 className="font-serif text-lg font-medium">{clientName} — Licences, Leases &amp; Permits</h3>
                    <p className="text-xs text-[var(--muted-foreground)]">Asset rights, custom instrument conditions, and renewal tracking scoped strictly to {clientName}.</p>
                </div>
                <form
                    onSubmit={async e => {
                        e.preventDefault();
                        const eid = licForm.entityId || defaultEntityId;
                        await createLicence({ ...licForm, entityId: eid });
                        setLicForm(f => ({
                            ...f,
                            title: "",
                            referenceNumber: "",
                            assetLocation: "",
                            expiryDate: "",
                            workProgrammeCommitments: "",
                            renewalConditions: "",
                            reportingRequirements: "",
                            changeOfControlConditions: "",
                            securityOrInsurance: "",
                            fees: "",
                        }));
                        await onRefresh();
                    }}
                    className="space-y-2.5"
                >
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                        <select value={licForm.entityId || defaultEntityId} onChange={e => setLicForm({ ...licForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                            {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                        </select>
                        <select value={licForm.instrumentType} onChange={e => setLicForm({ ...licForm, instrumentType: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                            <option value="OPL">OPL</option>
                            <option value="OML">OML</option>
                            <option value="lease">Lease</option>
                            <option value="permit">Permit</option>
                            <option value="approval">Approval</option>
                        </select>
                        <input required placeholder="Licence Title*" value={licForm.title} onChange={e => setLicForm({ ...licForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <input placeholder="Ref No." value={licForm.referenceNumber} onChange={e => setLicForm({ ...licForm, referenceNumber: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <input placeholder="Operator / Non-Operator" value={licForm.operatorStatus} onChange={e => setLicForm({ ...licForm, operatorStatus: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <input placeholder="Asset / Location" value={licForm.assetLocation} onChange={e => setLicForm({ ...licForm, assetLocation: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <input required type="date" value={licForm.expiryDate} onChange={e => setLicForm({ ...licForm, expiryDate: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <div className="flex gap-2">
                            <button type="button" onClick={() => setShowExtendedLic(v => !v)} className="px-3 py-2 border border-[var(--border)] text-xs rounded">
                                {showExtendedLic ? "Hide Terms" : "+ Asset Terms"}
                            </button>
                            <button type="submit" className="flex-1 px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Add Licence</button>
                        </div>
                    </div>
                    {showExtendedLic && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 p-3 rounded border border-[var(--border)] bg-[var(--muted)]/20">
                            <input placeholder="Work Programme Commitments" value={licForm.workProgrammeCommitments} onChange={e => setLicForm({ ...licForm, workProgrammeCommitments: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Renewal Conditions" value={licForm.renewalConditions} onChange={e => setLicForm({ ...licForm, renewalConditions: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Reporting Requirements" value={licForm.reportingRequirements} onChange={e => setLicForm({ ...licForm, reportingRequirements: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Change-of-Control Conditions" value={licForm.changeOfControlConditions} onChange={e => setLicForm({ ...licForm, changeOfControlConditions: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Security / Insurance" value={licForm.securityOrInsurance} onChange={e => setLicForm({ ...licForm, securityOrInsurance: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Fees / Royalties / Rents" value={licForm.fees} onChange={e => setLicForm({ ...licForm, fees: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        </div>
                    )}
                </form>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {licences.length === 0 ? (
                        <p className="text-xs text-[var(--muted-foreground)]">No licences or permits recorded for {clientName}.</p>
                    ) : licences.map(lic => (
                        <div key={lic._id} className="border border-[var(--border)] rounded-lg p-4 text-xs space-y-2">
                            <div className="flex justify-between">
                                <span className="font-mono font-bold text-[var(--primary)]">{lic.instrumentType} • {lic.referenceNumber || "N/A"}</span>
                                <span className="uppercase font-bold">{lic.status}</span>
                            </div>
                            <div className="font-semibold text-sm">{lic.title}</div>
                            <div className="text-[var(--muted-foreground)]">{lic.entityId?.name} • {lic.operatorStatus || "operator"} • {lic.assetLocation || "N/A"} • Exp: {new Date(lic.expiryDate).toLocaleDateString()}</div>
                            <div className="flex gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={async () => {
                                        const title = window.prompt("Condition Obligation (e.g. Royalty Payment / Local Content):");
                                        const deadline = window.prompt("Deadline (YYYY-MM-DD):");
                                        if (title && deadline) {
                                            await addLicenceCondition(lic._id, { title, legalDeadline: deadline });
                                            await onRefresh();
                                        }
                                    }}
                                    className="px-2 py-1 border border-[var(--border)] rounded"
                                >
                                    + Condition Obligation
                                </button>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        const newExp = window.prompt("New Expiry Date (YYYY-MM-DD, optional):");
                                        const ref = window.prompt("Replacement Instrument Ref (optional):");
                                        await recordLicenceRenewal(lic._id, {
                                            status: newExp ? "active" : "renewal_in_progress",
                                            renewalSubmissionDate: new Date().toISOString(),
                                            newExpiryDate: newExp || undefined,
                                            replacementInstrumentRef: ref || undefined,
                                        });
                                        await onRefresh();
                                    }}
                                    className="px-2 py-1 bg-[var(--primary)] text-white rounded"
                                >
                                    Record Renewal
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (activeTab === "contracts") {
        return (
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-4">
                <div>
                    <h3 className="font-serif text-lg font-medium">{clientName} — Contracts, Clauses, Defaults &amp; Transactions</h3>
                    <p className="text-xs text-[var(--muted-foreground)]">Commercial agreements, clause performance obligations, defaults, transaction checklist, and issues/decisions scoped to {clientName}.</p>
                </div>
                <form
                    onSubmit={async e => {
                        e.preventDefault();
                        const eid = cForm.entityId || defaultEntityId;
                        await createContract({ ...cForm, entityId: eid });
                        setCForm(f => ({ ...f, title: "", contractReference: "", counterparty: "" }));
                        await onRefresh();
                    }}
                    className="grid grid-cols-1 md:grid-cols-6 gap-2.5"
                >
                    <select value={cForm.entityId || defaultEntityId} onChange={e => setCForm({ ...cForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                        {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                    </select>
                    <input required placeholder="Contract Title*" value={cForm.title} onChange={e => setCForm({ ...cForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <input placeholder="Ref No." value={cForm.contractReference} onChange={e => setCForm({ ...cForm, contractReference: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <input required placeholder="Counterparty*" value={cForm.counterparty} onChange={e => setCForm({ ...cForm, counterparty: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <select value={cForm.transactionPhase} onChange={e => setCForm({ ...cForm, transactionPhase: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                        <option value="due_diligence">Due Diligence</option>
                        <option value="drafting">Drafting</option>
                        <option value="signing">Signing</option>
                        <option value="closing">Closing</option>
                        <option value="post_closing">Post-Closing</option>
                    </select>
                    <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Add Contract</button>
                </form>
                <div className="space-y-3">
                    {contracts.length === 0 ? (
                        <div className="p-4 text-xs text-[var(--muted-foreground)] border border-[var(--border)] rounded">No contracts recorded for {clientName}.</div>
                    ) : contracts.map(c => (
                        <div key={c._id} className="p-4 border border-[var(--border)] rounded-lg space-y-2 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <div className="font-medium text-sm">{c.title} {c.contractReference ? `(${c.contractReference})` : ""}</div>
                                    <div className="text-[var(--muted-foreground)]">{c.entityId?.name} • Counterparty: {c.counterparty} • Phase: {c.transactionPhase}</div>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="uppercase font-bold px-2 py-0.5 rounded bg-blue-500/15 text-blue-600">{c.status}</span>
                                    <button type="button" onClick={async () => { const ref = window.prompt("Clause Ref (e.g. 5.2):"); const sum = window.prompt("Obligation Summary:"); const due = window.prompt("Due Date (YYYY-MM-DD):"); if (ref && sum) { await addContractClause(c._id, { clauseRef: ref, obligationSummary: sum, dueDate: due || undefined }); await onRefresh(); } }} className="px-2 py-1 border border-[var(--border)] rounded">+ Clause</button>
                                    <button type="button" onClick={async () => { const desc = window.prompt("Default Notice Description:"); const days = Number(window.prompt("Cure Period (days):", "14")); if (desc) { await recordContractDefault(c._id, { curePeriodDays: days || 14, description: desc }); await onRefresh(); } }} className="px-2 py-1 border border-[var(--border)] rounded">Log Default</button>
                                    <button type="button" onClick={async () => { const title = window.prompt("Checklist / CP Item:"); if (title) { await addContractChecklistItem(c._id, { title, phase: c.transactionPhase }); await onRefresh(); } }} className="px-2 py-1 border border-[var(--border)] rounded">+ CP / Gate</button>
                                    <button type="button" onClick={async () => { const title = window.prompt("Issue / Decision Title:"); const decision = window.prompt("Decision (leave blank if still a proposal):"); if (title) { await addContractIssue(c._id, { title, proposalVsDecision: decision ? "decision" : "proposal", decision: decision || undefined }); await onRefresh(); } }} className="px-2 py-1 border border-[var(--border)] rounded">+ Issue</button>
                                </div>
                            </div>
                            {(c.clauses?.length > 0 || c.defaults?.length > 0 || c.transactionChecklist?.length > 0 || c.issuesAndDecisions?.length > 0) && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-[var(--border)]">
                                    {c.clauses?.map((cl: any, idx: number) => (
                                        <div key={`cl-${idx}`} className="p-2 rounded bg-[var(--muted)]/30">Clause {cl.clauseRef}: {cl.obligationSummary}</div>
                                    ))}
                                    {c.defaults?.map((df: any, idx: number) => (
                                        <div key={`df-${idx}`} className="p-2 rounded bg-red-500/10 text-red-600">Default: {df.description} (Cure: {new Date(df.cureDeadline).toLocaleDateString()})</div>
                                    ))}
                                    {c.transactionChecklist?.map((chk: any, idx: number) => (
                                        <div key={`chk-${idx}`} className="p-2 rounded bg-[var(--muted)]/30 flex justify-between items-center">
                                            <span>[{chk.phase}] {chk.title}</span>
                                            <button type="button" onClick={async () => { await toggleContractChecklistItem(c._id, idx, chk.status === "completed" ? "pending" : "completed"); await onRefresh(); }} className="underline">{chk.status}</button>
                                        </div>
                                    ))}
                                    {c.issuesAndDecisions?.map((iss: any, idx: number) => (
                                        <div key={`iss-${idx}`} className="p-2 rounded bg-amber-500/10">[{iss.proposalVsDecision || "issue"}] {iss.title} {iss.decision ? `→ ${iss.decision}` : ""}</div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h3 className="font-serif text-lg font-medium">{clientName} — Risk Register, Reports &amp; Regulatory Intelligence</h3>
                    <p className="text-xs text-[var(--muted-foreground)]">Entity risk tracking, verified vs. client-supplied report export, and regulatory change activation.</p>
                </div>
                <button
                    type="button"
                    onClick={async () => {
                        const report = await exportComplianceReport(defaultEntityId);
                        const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `${clientName.replace(/\s+/g, "-").toLowerCase()}-compliance-report.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                    }}
                    className="px-3 py-1.5 bg-[var(--primary)] text-white text-xs font-medium rounded"
                >
                    Export Company Report
                </button>
            </div>
            <form
                onSubmit={async e => {
                    e.preventDefault();
                    const eid = rForm.entityId || defaultEntityId;
                    await createRisk({ ...rForm, entityId: eid });
                    setRForm(f => ({ ...f, title: "" }));
                    await onRefresh();
                }}
                className="grid grid-cols-1 md:grid-cols-6 gap-2.5"
            >
                <select value={rForm.entityId || defaultEntityId} onChange={e => setRForm({ ...rForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                    {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                </select>
                <input required placeholder="Risk Title*" value={rForm.title} onChange={e => setRForm({ ...rForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                <input type="number" min={1} max={5} value={rForm.likelihood} onChange={e => setRForm({ ...rForm, likelihood: Number(e.target.value) })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                <input type="number" min={1} max={5} value={rForm.impact} onChange={e => setRForm({ ...rForm, impact: Number(e.target.value) })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                <select value={rForm.dataConfidence} onChange={e => setRForm({ ...rForm, dataConfidence: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                    <option value="verified">Verified</option>
                    <option value="client_supplied">Client-Supplied</option>
                </select>
                <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Log Risk</button>
            </form>
            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded">
                {risks.length === 0 ? (
                    <div className="p-4 text-xs text-[var(--muted-foreground)]">No risk items logged for {clientName}.</div>
                ) : risks.map(r => (
                    <div key={r._id} className="p-3 flex items-center justify-between text-xs">
                        <div>
                            <div className="font-medium text-sm">{r.title}</div>
                            <div className="text-[var(--muted-foreground)]">{r.entityId?.name} • {r.dataConfidence}</div>
                        </div>
                        <span className="uppercase font-bold px-2 py-0.5 rounded bg-red-500/15 text-red-500">{r.rating}</span>
                    </div>
                ))}
            </div>

            <div className="pt-4 border-t border-[var(--border)] space-y-3">
                <div className="text-xs font-mono uppercase text-[var(--muted-foreground)]">Regulatory Intelligence (Law Changes → Verify &amp; Activate Rule)</div>
                <form
                    onSubmit={async e => {
                        e.preventDefault();
                        await createRegulatoryUpdate({ ...intelForm, impactedEntityIds: entities.map(en => en._id) });
                        setIntelForm({ title: "", authority: "CAC / NUPRC", jurisdiction: "Nigeria", summary: "" });
                        const d = await fetchRegulatoryUpdates();
                        setIntelUpdates(Array.isArray(d) ? d : []);
                    }}
                    className="grid grid-cols-1 md:grid-cols-4 gap-2.5"
                >
                    <input required placeholder="Law / Circular Title*" value={intelForm.title} onChange={e => setIntelForm({ ...intelForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <input placeholder="Authority" value={intelForm.authority} onChange={e => setIntelForm({ ...intelForm, authority: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <input required placeholder="Summary*" value={intelForm.summary} onChange={e => setIntelForm({ ...intelForm, summary: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Log Change</button>
                </form>
                <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded">
                    {intelUpdates.map(u => (
                        <div key={u._id} className="p-3 flex items-center justify-between text-xs">
                            <div>
                                <div className="font-medium">{u.title}</div>
                                <div className="text-[var(--muted-foreground)]">{u.authority} — {u.summary}</div>
                            </div>
                            {u.verificationStatus === "rule_activated" ? (
                                <span className="px-2 py-0.5 rounded bg-green-500/15 text-green-600 font-bold uppercase">Rule Activated</span>
                            ) : (
                                <button type="button" onClick={async () => { await verifyAndActivateRule(u._id); const d = await fetchRegulatoryUpdates(); setIntelUpdates(Array.isArray(d) ? d : []); }} className="px-2.5 py-1 bg-[var(--primary)] text-white rounded">Verify &amp; Activate</button>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
