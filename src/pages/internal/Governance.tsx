import { useEffect, useState } from "react";
import {
    fetchEntities,
    fetchStatutoryRegisters,
    addRegisterEntry,
    fetchCorporateEvents,
    createCorporateEvent,
    verifyCorporateEvent,
    fetchBoardMeetings,
    createBoardMeeting,
    updateBoardMeeting,
    convertResolutionToTask,
} from "../../api";

export default function Governance() {
    const [tab, setTab] = useState<"registers" | "events" | "boardroom">("registers");
    const [entities, setEntities] = useState<any[]>([]);
    const [registers, setRegisters] = useState<any[]>([]);
    const [events, setEvents] = useState<any[]>([]);
    const [meetings, setMeetings] = useState<any[]>([]);
    const [selectedEntity, setSelectedEntity] = useState("");
    const [loading, setLoading] = useState(true);

    const [regForm, setRegForm] = useState({ entityId: "", registerType: "directors", name: "", roleOrCapacity: "", holdingOrShare: "" });
    const [evForm, setEvForm] = useState({ entityId: "", eventType: "Allotment of Shares", title: "", effectiveDate: "" });
    const [meetForm, setMeetForm] = useState({ entityId: "", title: "", meetingType: "Board Meeting", scheduledDate: "", resolutionTitle: "" });

    const loadAll = async (entityId?: string) => {
        setLoading(true);
        try {
            const [ents, regs, evs, mts] = await Promise.all([
                fetchEntities().catch(() => []),
                fetchStatutoryRegisters(entityId || undefined).catch(() => []),
                fetchCorporateEvents(entityId || undefined).catch(() => []),
                fetchBoardMeetings(entityId || undefined).catch(() => []),
            ]);
            setEntities(Array.isArray(ents) ? ents : []);
            setRegisters(Array.isArray(regs) ? regs : []);
            setEvents(Array.isArray(evs) ? evs : []);
            setMeetings(Array.isArray(mts) ? mts : []);
            if (ents?.length && !regForm.entityId) {
                const firstId = ents[0]._id;
                setRegForm(f => ({ ...f, entityId: firstId }));
                setEvForm(f => ({ ...f, entityId: firstId }));
                setMeetForm(f => ({ ...f, entityId: firstId }));
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAll(selectedEntity);
    }, [selectedEntity]);

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="font-serif text-3xl font-semibold text-[var(--foreground)]">Corporate Governance &amp; Boardroom</h1>
                    <p className="text-sm text-[var(--muted-foreground)] mt-1">
                        Statutory registers, corporate events with auto-generated filings, and board meetings/resolutions.
                    </p>
                </div>
                <select
                    value={selectedEntity}
                    onChange={e => setSelectedEntity(e.target.value)}
                    className="px-3 py-2 text-sm border rounded bg-[var(--card)] border-[var(--border)]"
                >
                    <option value="">All Entities ({entities.length})</option>
                    {entities.map(ent => (
                        <option key={ent._id} value={ent._id}>{ent.name}</option>
                    ))}
                </select>
            </div>

            <div className="flex gap-2 border-b border-[var(--border)] pb-2">
                {(["registers", "events", "boardroom"] as const).map(t => (
                    <button
                        key={t}
                        onClick={() => setTab(t)}
                        className={`px-4 py-1.5 text-xs font-semibold rounded capitalize ${tab === t ? "bg-[var(--primary)] text-white" : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"}`}
                    >
                        {t === "registers" ? "Statutory Registers" : t === "events" ? "Corporate Events" : "Boardroom & Resolutions"}
                    </button>
                ))}
            </div>

            {loading ? (
                <div className="p-8 text-center text-sm text-[var(--muted-foreground)]">Loading governance records...</div>
            ) : tab === "registers" ? (
                <div className="space-y-6">
                    <form
                        onSubmit={async e => {
                            e.preventDefault();
                            if (!regForm.entityId || !regForm.name) return;
                            await addRegisterEntry(regForm.entityId, regForm.registerType, {
                                name: regForm.name,
                                roleOrCapacity: regForm.roleOrCapacity,
                                holdingOrShare: regForm.holdingOrShare,
                                effectiveDate: new Date().toISOString(),
                            });
                            setRegForm(f => ({ ...f, name: "", roleOrCapacity: "", holdingOrShare: "" }));
                            loadAll(selectedEntity);
                        }}
                        className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4 grid grid-cols-1 md:grid-cols-6 gap-3"
                    >
                        <select value={regForm.entityId} onChange={e => setRegForm({ ...regForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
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

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {registers.map(reg => (
                            <div key={reg._id} className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="font-serif font-semibold text-base capitalize">{String(reg.registerType).replace(/_/g, " ")}</span>
                                    <span className="text-xs font-mono text-[var(--primary)]">{reg.entityId?.name || "Entity"}</span>
                                </div>
                                <div className="divide-y divide-[var(--border)]">
                                    {(reg.entries || []).map((entry: any, idx: number) => (
                                        <div key={idx} className="py-2 text-xs flex justify-between gap-2">
                                            <div>
                                                <div className="font-medium text-[var(--foreground)]">{entry.name}</div>
                                                <div className="text-[var(--muted-foreground)]">{entry.roleOrCapacity} {entry.holdingOrShare ? `• ${entry.holdingOrShare}` : ""}</div>
                                            </div>
                                            <span className="px-2 py-0.5 rounded bg-green-500/15 text-green-600 h-fit uppercase text-[10px] font-bold">{entry.status}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ) : tab === "events" ? (
                <div className="space-y-6">
                    <form
                        onSubmit={async e => {
                            e.preventDefault();
                            if (!evForm.entityId || !evForm.title || !evForm.effectiveDate) return;
                            await createCorporateEvent(evForm);
                            setEvForm(f => ({ ...f, title: "", effectiveDate: "" }));
                            loadAll(selectedEntity);
                        }}
                        className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4 grid grid-cols-1 md:grid-cols-5 gap-3"
                    >
                        <select value={evForm.entityId} onChange={e => setEvForm({ ...evForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                            {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                        </select>
                        <input required placeholder="Event Type (e.g. Change of Director)" value={evForm.eventType} onChange={e => setEvForm({ ...evForm, eventType: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <input required placeholder="Event Title*" value={evForm.title} onChange={e => setEvForm({ ...evForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <input required type="date" value={evForm.effectiveDate} onChange={e => setEvForm({ ...evForm, effectiveDate: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Record Event</button>
                    </form>

                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg divide-y divide-[var(--border)]">
                        {events.map(ev => (
                            <div key={ev._id} className="p-4 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium text-sm text-[var(--foreground)]">{ev.title}</div>
                                    <div className="text-xs text-[var(--muted-foreground)]">
                                        {ev.entityId?.name} • {ev.eventType} • Effective: {new Date(ev.effectiveDate).toLocaleDateString()}
                                    </div>
                                </div>
                                {ev.verified ? (
                                    <span className="text-xs px-2.5 py-1 rounded bg-green-500/15 text-green-600 font-medium">
                                        Verified (Filing &amp; Task Generated)
                                    </span>
                                ) : (
                                    <button
                                        onClick={async () => {
                                            await verifyCorporateEvent(ev._id);
                                            loadAll(selectedEntity);
                                        }}
                                        className="px-3 py-1.5 bg-[var(--primary)] text-white text-xs font-medium rounded"
                                    >
                                        Verify &amp; Generate Filing
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="space-y-6">
                    <form
                        onSubmit={async e => {
                            e.preventDefault();
                            if (!meetForm.entityId || !meetForm.title || !meetForm.scheduledDate) return;
                            await createBoardMeeting({
                                entityId: meetForm.entityId,
                                title: meetForm.title,
                                meetingType: meetForm.meetingType,
                                scheduledDate: meetForm.scheduledDate,
                                resolutions: meetForm.resolutionTitle ? [{ title: meetForm.resolutionTitle, status: "open" }] : [],
                            });
                            setMeetForm(f => ({ ...f, title: "", scheduledDate: "", resolutionTitle: "" }));
                            loadAll(selectedEntity);
                        }}
                        className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4 grid grid-cols-1 md:grid-cols-5 gap-3"
                    >
                        <select value={meetForm.entityId} onChange={e => setMeetForm({ ...meetForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                            {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                        </select>
                        <input required placeholder="Meeting Title*" value={meetForm.title} onChange={e => setMeetForm({ ...meetForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <input required type="date" value={meetForm.scheduledDate} onChange={e => setMeetForm({ ...meetForm, scheduledDate: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <input placeholder="Initial Resolution (Optional)" value={meetForm.resolutionTitle} onChange={e => setMeetForm({ ...meetForm, resolutionTitle: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Schedule Meeting</button>
                    </form>

                    <div className="space-y-4">
                        {meetings.map(m => (
                            <div key={m._id} className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-5 space-y-3">
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <div className="font-serif font-semibold text-lg">{m.title}</div>
                                        <div className="text-xs text-[var(--muted-foreground)]">
                                            {m.entityId?.name} • {m.meetingType} • {new Date(m.scheduledDate).toLocaleDateString()} • Minutes: <span className="uppercase font-bold">{m.minutesStatus}</span>
                                        </div>
                                    </div>
                                    {m.minutesStatus !== "locked" && (
                                        <button
                                            onClick={async () => {
                                                await updateBoardMeeting(m._id, { minutesStatus: "locked" });
                                                loadAll(selectedEntity);
                                            }}
                                            className="px-3 py-1.5 border border-[var(--border)] text-xs font-medium rounded hover:bg-[var(--muted)]"
                                        >
                                            Lock Minutes
                                        </button>
                                    )}
                                </div>
                                {(m.resolutions || []).length > 0 && (
                                    <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                                        <div className="text-[11px] font-mono uppercase text-[var(--muted-foreground)]">Resolutions</div>
                                        {m.resolutions.map((r: any, idx: number) => (
                                            <div key={idx} className="flex items-center justify-between text-xs bg-[var(--muted)]/30 p-2.5 rounded">
                                                <span>{r.title}</span>
                                                {r.generatedTaskId ? (
                                                    <span className="text-green-600 font-medium">Task Assigned</span>
                                                ) : (
                                                    <button
                                                        onClick={async () => {
                                                            await convertResolutionToTask(m._id, idx);
                                                            loadAll(selectedEntity);
                                                        }}
                                                        className="text-[var(--primary)] hover:underline font-medium"
                                                    >
                                                        Convert to Task →
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
