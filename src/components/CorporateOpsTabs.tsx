import { useState } from "react";
import {
    addRegisterEntry,
    createCorporateEvent,
    verifyCorporateEvent,
    createBoardMeeting,
    updateBoardMeeting,
    convertResolutionToTask,
    createObligation,
    extendObligation,
    closeObligation,
    createLicence,
    createContract,
    recordContractDefault,
    createRisk,
    exportComplianceReport,
} from "../api";

export type CorporateTabKey = "overview" | "governance" | "obligations" | "licences" | "contracts" | "risk";

interface Props {
    activeTab: Exclude<CorporateTabKey, "overview">;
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

export default function CorporateOpsTabs({
    activeTab,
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

    const [govSubTab, setGovSubTab] = useState<"registers" | "events" | "boardroom">("registers");
    const [regForm, setRegForm] = useState({ entityId: defaultEntityId, registerType: "directors", name: "", roleOrCapacity: "", holdingOrShare: "" });
    const [evForm, setEvForm] = useState({ entityId: defaultEntityId, eventType: "Change of Director", title: "", effectiveDate: "" });
    const [meetForm, setMeetForm] = useState({ entityId: defaultEntityId, title: "", meetingType: "Board Meeting", scheduledDate: "", resolutionTitle: "" });

    const [obForm, setObForm] = useState({ entityId: defaultEntityId, title: "", legalDeadline: "" });
    const [obError, setObError] = useState("");

    const [licForm, setLicForm] = useState({ entityId: defaultEntityId, instrumentType: "OML", title: "", referenceNumber: "", issuingAuthority: "NUPRC", expiryDate: "" });
    const [cForm, setCForm] = useState({ entityId: defaultEntityId, title: "", counterparty: "", transactionPhase: "post_closing" });
    const [rForm, setRForm] = useState({ entityId: defaultEntityId, title: "", likelihood: 3, impact: 4, dataConfidence: "verified" });

    if (entities.length === 0) {
        return (
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-8 text-center text-sm text-[var(--muted-foreground)]">
                Add at least one corporate entity/subsidiary for {clientName} above to manage {activeTab}.
            </div>
        );
    }

    if (activeTab === "governance") {
        return (
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
                    <div>
                        <h3 className="font-serif text-lg font-medium">{clientName} — Corporate Governance</h3>
                        <p className="text-xs text-[var(--muted-foreground)]">Statutory registers, corporate events, and board meetings scoped to this company.</p>
                    </div>
                    <div className="flex gap-2">
                        {(["registers", "events", "boardroom"] as const).map(t => (
                            <button
                                key={t}
                                type="button"
                                onClick={() => setGovSubTab(t)}
                                className={`px-3 py-1.5 text-xs font-medium rounded ${govSubTab === t ? "bg-[var(--primary)] text-white" : "border border-[var(--border)] text-[var(--muted-foreground)]"}`}
                            >
                                {t === "registers" ? "Statutory Registers" : t === "events" ? "Corporate Events" : "Boardroom"}
                            </button>
                        ))}
                    </div>
                </div>

                {govSubTab === "registers" && (
                    <div className="space-y-4">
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
                                <option value="directors">Directors</option>
                                <option value="shareholders">Shareholders</option>
                                <option value="beneficial_owners">Beneficial Owners (PSC)</option>
                                <option value="secretaries">Company Secretaries</option>
                                <option value="allotments">Allotments</option>
                                <option value="charges">Charges</option>
                                <option value="powers_of_attorney">Powers of Attorney</option>
                            </select>
                            <input required placeholder="Full Name / Party*" value={regForm.name} onChange={e => setRegForm({ ...regForm, name: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Role / Capacity" value={regForm.roleOrCapacity} onChange={e => setRegForm({ ...regForm, roleOrCapacity: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Shares / % Holding" value={regForm.holdingOrShare} onChange={e => setRegForm({ ...regForm, holdingOrShare: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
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
                            <input required placeholder="Event Type*" value={evForm.eventType} onChange={e => setEvForm({ ...evForm, eventType: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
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
                                        <span className="px-2 py-0.5 rounded bg-green-500/15 text-green-600 font-medium">Verified (Filing Generated)</span>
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
                            className="grid grid-cols-1 md:grid-cols-5 gap-2.5"
                        >
                            <select value={meetForm.entityId || defaultEntityId} onChange={e => setMeetForm({ ...meetForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                                {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                            </select>
                            <input required placeholder="Meeting Title*" value={meetForm.title} onChange={e => setMeetForm({ ...meetForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input required type="date" value={meetForm.scheduledDate} onChange={e => setMeetForm({ ...meetForm, scheduledDate: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <input placeholder="Resolution (Optional)" value={meetForm.resolutionTitle} onChange={e => setMeetForm({ ...meetForm, resolutionTitle: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Schedule Meeting</button>
                        </form>
                        <div className="space-y-3">
                            {meetings.length === 0 ? (
                                <p className="text-xs text-[var(--muted-foreground)]">No board meetings recorded for {clientName}.</p>
                            ) : meetings.map(m => (
                                <div key={m._id} className="border border-[var(--border)] rounded-lg p-4 space-y-2 text-xs">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <div className="font-semibold text-sm">{m.title}</div>
                                            <div className="text-[var(--muted-foreground)]">{m.entityId?.name} • {new Date(m.scheduledDate).toLocaleDateString()} • Minutes: {m.minutesStatus}</div>
                                        </div>
                                        {m.minutesStatus !== "locked" && (
                                            <button type="button" onClick={async () => { await updateBoardMeeting(m._id, { minutesStatus: "locked" }); await onRefresh(); }} className="px-2.5 py-1 border border-[var(--border)] rounded">
                                                Lock Minutes
                                            </button>
                                        )}
                                    </div>
                                    {(m.resolutions || []).map((r: any, idx: number) => (
                                        <div key={idx} className="flex items-center justify-between bg-[var(--muted)]/30 p-2 rounded">
                                            <span>{r.title}</span>
                                            {r.generatedTaskId ? (
                                                <span className="text-green-600 font-medium">Task Assigned</span>
                                            ) : (
                                                <button type="button" onClick={async () => { await convertResolutionToTask(m._id, idx); await onRefresh(); }} className="text-[var(--primary)] hover:underline">
                                                    Convert to Task →
                                                </button>
                                            )}
                                        </div>
                                    ))}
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
                <div>
                    <h3 className="font-serif text-lg font-medium">{clientName} — Compliance Obligations</h3>
                    <p className="text-xs text-[var(--muted-foreground)]">Obligations and statutory deadlines scoped strictly to {clientName}.</p>
                </div>
                {obError && <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-xs text-red-500">{obError}</div>}
                <form
                    onSubmit={async e => {
                        e.preventDefault();
                        setObError("");
                        const eid = obForm.entityId || defaultEntityId;
                        await createObligation({ ...obForm, entityId: eid, sourceType: "statute" });
                        setObForm(f => ({ ...f, title: "", legalDeadline: "" }));
                        await onRefresh();
                    }}
                    className="grid grid-cols-1 md:grid-cols-4 gap-2.5"
                >
                    <select value={obForm.entityId || defaultEntityId} onChange={e => setObForm({ ...obForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                        {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                    </select>
                    <input required placeholder="Obligation Title*" value={obForm.title} onChange={e => setObForm({ ...obForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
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
                                <div className="text-[var(--muted-foreground)]">{ob.entityId?.name} • Due {new Date(ob.legalDeadline).toLocaleDateString()}</div>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="uppercase font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-600">{ob.status}</span>
                                {ob.status !== "completed" && (
                                    <>
                                        <button type="button" onClick={async () => { const d = window.prompt("New deadline (YYYY-MM-DD):"); const r = window.prompt("Reason:"); if (d && r) { await extendObligation(ob._id, d, r); await onRefresh(); } }} className="px-2 py-1 border border-[var(--border)] rounded">Extend</button>
                                        <button type="button" onClick={async () => { const doc = window.prompt("Evidence Document ID / Ref:"); if (!doc) return; try { await closeObligation(ob._id, [doc], "Closed with evidence"); await onRefresh(); } catch (err: any) { setObError(err.message); } }} className="px-2 py-1 bg-[var(--primary)] text-white rounded">Close w/ Evidence</button>
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (activeTab === "licences") {
        return (
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-4">
                <div>
                    <h3 className="font-serif text-lg font-medium">{clientName} — Licences, Leases &amp; Permits</h3>
                    <p className="text-xs text-[var(--muted-foreground)]">Asset rights and regulatory permits scoped strictly to {clientName}.</p>
                </div>
                <form
                    onSubmit={async e => {
                        e.preventDefault();
                        const eid = licForm.entityId || defaultEntityId;
                        await createLicence({ ...licForm, entityId: eid });
                        setLicForm(f => ({ ...f, title: "", referenceNumber: "", expiryDate: "" }));
                        await onRefresh();
                    }}
                    className="grid grid-cols-1 md:grid-cols-6 gap-2.5"
                >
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
                    <input required type="date" value={licForm.expiryDate} onChange={e => setLicForm({ ...licForm, expiryDate: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Add Licence</button>
                </form>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {licences.length === 0 ? (
                        <p className="text-xs text-[var(--muted-foreground)]">No licences or permits recorded for {clientName}.</p>
                    ) : licences.map(lic => (
                        <div key={lic._id} className="border border-[var(--border)] rounded-lg p-4 text-xs space-y-1.5">
                            <div className="font-mono font-bold text-[var(--primary)]">{lic.instrumentType} • {lic.referenceNumber || "N/A"}</div>
                            <div className="font-semibold text-sm">{lic.title}</div>
                            <div className="text-[var(--muted-foreground)]">{lic.entityId?.name} • Expiry: {new Date(lic.expiryDate).toLocaleDateString()}</div>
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
                    <h3 className="font-serif text-lg font-medium">{clientName} — Contracts &amp; Defaults</h3>
                    <p className="text-xs text-[var(--muted-foreground)]">Commercial agreements and default cure tracking scoped strictly to {clientName}.</p>
                </div>
                <form
                    onSubmit={async e => {
                        e.preventDefault();
                        const eid = cForm.entityId || defaultEntityId;
                        await createContract({ ...cForm, entityId: eid });
                        setCForm(f => ({ ...f, title: "", counterparty: "" }));
                        await onRefresh();
                    }}
                    className="grid grid-cols-1 md:grid-cols-5 gap-2.5"
                >
                    <select value={cForm.entityId || defaultEntityId} onChange={e => setCForm({ ...cForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                        {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                    </select>
                    <input required placeholder="Contract Title*" value={cForm.title} onChange={e => setCForm({ ...cForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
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
                <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded">
                    {contracts.length === 0 ? (
                        <div className="p-4 text-xs text-[var(--muted-foreground)]">No contracts recorded for {clientName}.</div>
                    ) : contracts.map(c => (
                        <div key={c._id} className="p-3 flex items-center justify-between text-xs">
                            <div>
                                <div className="font-medium text-sm">{c.title}</div>
                                <div className="text-[var(--muted-foreground)]">{c.entityId?.name} • {c.counterparty} • {c.transactionPhase}</div>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="uppercase font-bold px-2 py-0.5 rounded bg-blue-500/15 text-blue-600">{c.status}</span>
                                <button type="button" onClick={async () => { const desc = window.prompt("Default Notice Description:"); const days = Number(window.prompt("Cure Period (days):", "14")); if (desc) { await recordContractDefault(c._id, { curePeriodDays: days || 14, description: desc }); await onRefresh(); } }} className="px-2 py-1 border border-[var(--border)] rounded">Log Default</button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h3 className="font-serif text-lg font-medium">{clientName} — Risk Register &amp; Compliance Report</h3>
                    <p className="text-xs text-[var(--muted-foreground)]">Entity risk tracking and report export scoped strictly to {clientName}.</p>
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
        </div>
    );
}
