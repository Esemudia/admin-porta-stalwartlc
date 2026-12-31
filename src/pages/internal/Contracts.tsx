import { useEffect, useState } from "react";
import {
    fetchEntities,
    fetchContracts,
    createContract,
    recordContractDefault,
    fetchWorkstreams,
    createWorkstream,
    publishWorkstream,
    fetchMatters,
    fetchExternalOrganisations,
} from "../../api";

export default function Contracts() {
    const [tab, setTab] = useState<"contracts" | "workstreams">("contracts");
    const [entities, setEntities] = useState<any[]>([]);
    const [contracts, setContracts] = useState<any[]>([]);
    const [workstreams, setWorkstreams] = useState<any[]>([]);
    const [matters, setMatters] = useState<any[]>([]);
    const [orgs, setOrgs] = useState<any[]>([]);

    const [cForm, setCForm] = useState({ entityId: "", title: "", counterparty: "", transactionPhase: "post_closing" });
    const [wForm, setWForm] = useState({ engagementId: "", organisationId: "", title: "", budgetAmount: 0 });

    const loadAll = async () => {
        const [ents, cons, ws, mats, extOrgs] = await Promise.all([
            fetchEntities().catch(() => []),
            fetchContracts().catch(() => []),
            fetchWorkstreams().catch(() => []),
            fetchMatters().catch(() => []),
            fetchExternalOrganisations().catch(() => []),
        ]);
        setEntities(ents || []);
        setContracts(cons || []);
        setWorkstreams(ws || []);
        setMatters(mats || []);
        setOrgs(extOrgs || []);
        if (ents?.length && !cForm.entityId) setCForm(f => ({ ...f, entityId: ents[0]._id }));
        if (mats?.length && !wForm.engagementId) setWForm(f => ({ ...f, engagementId: mats[0]._id }));
    };

    useEffect(() => {
        loadAll();
    }, []);

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-10">
            <div>
                <h1 className="font-serif text-3xl font-semibold text-[var(--foreground)]">Contracts, Transactions &amp; Workstreams</h1>
                <p className="text-sm text-[var(--muted-foreground)] mt-1">
                    Manage contracts, default cure deadlines, and multi-firm external workstreams &amp; budgets.
                </p>
            </div>

            <div className="flex gap-2 border-b border-[var(--border)] pb-2">
                <button onClick={() => setTab("contracts")} className={`px-4 py-1.5 text-xs font-semibold rounded ${tab === "contracts" ? "bg-[var(--primary)] text-white" : "text-[var(--muted-foreground)]"}`}>Contracts &amp; Defaults</button>
                <button onClick={() => setTab("workstreams")} className={`px-4 py-1.5 text-xs font-semibold rounded ${tab === "workstreams" ? "bg-[var(--primary)] text-white" : "text-[var(--muted-foreground)]"}`}>External Workstreams &amp; Budgets</button>
            </div>

            {tab === "contracts" ? (
                <div className="space-y-6">
                    <form
                        onSubmit={async e => {
                            e.preventDefault();
                            await createContract(cForm);
                            setCForm(f => ({ ...f, title: "", counterparty: "" }));
                            loadAll();
                        }}
                        className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4 grid grid-cols-1 md:grid-cols-5 gap-3"
                    >
                        <select value={cForm.entityId} onChange={e => setCForm({ ...cForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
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
                        <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Register Contract</button>
                    </form>

                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg divide-y divide-[var(--border)]">
                        {contracts.map(c => (
                            <div key={c._id} className="p-4 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium text-sm">{c.title}</div>
                                    <div className="text-xs text-[var(--muted-foreground)]">{c.entityId?.name} • Counterparty: {c.counterparty} • Phase: {c.transactionPhase}</div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${c.status === "default_notice" ? "bg-red-500/15 text-red-500" : "bg-green-500/15 text-green-600"}`}>{c.status}</span>
                                    <button
                                        onClick={async () => {
                                            const desc = window.prompt("Default Notice Description:");
                                            const days = Number(window.prompt("Cure Period (days):", "14"));
                                            if (desc) {
                                                await recordContractDefault(c._id, { curePeriodDays: days || 14, description: desc });
                                                loadAll();
                                            }
                                        }}
                                        className="px-2.5 py-1 border border-[var(--border)] text-xs rounded hover:bg-[var(--muted)]"
                                    >
                                        Log Default / Cure
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="space-y-6">
                    <form
                        onSubmit={async e => {
                            e.preventDefault();
                            await createWorkstream(wForm);
                            setWForm(f => ({ ...f, title: "", budgetAmount: 0 }));
                            loadAll();
                        }}
                        className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4 grid grid-cols-1 md:grid-cols-5 gap-3"
                    >
                        <select value={wForm.engagementId} onChange={e => setWForm({ ...wForm, engagementId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                            {matters.map(m => <option key={m._id} value={m._id}>{m.title}</option>)}
                        </select>
                        <select value={wForm.organisationId} onChange={e => setWForm({ ...wForm, organisationId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                            <option value="">Internal / Select Firm...</option>
                            {orgs.map(o => <option key={o._id} value={o._id}>{o.name}</option>)}
                        </select>
                        <input required placeholder="Workstream Title*" value={wForm.title} onChange={e => setWForm({ ...wForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <input type="number" placeholder="Budget (NGN)" value={wForm.budgetAmount} onChange={e => setWForm({ ...wForm, budgetAmount: Number(e.target.value) })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Add Workstream</button>
                    </form>

                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg divide-y divide-[var(--border)]">
                        {workstreams.map(w => (
                            <div key={w._id} className="p-4 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium text-sm">{w.title}</div>
                                    <div className="text-xs text-[var(--muted-foreground)]">
                                        {w.engagementId?.title || "Engagement"} • {w.organisationId?.name || "Stalwart Internal"} • Budget: {w.currency} {(w.budgetAmount || 0).toLocaleString()}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-600">{w.publicationState}</span>
                                    {w.publicationState !== "client_published" && (
                                        <button onClick={async () => { await publishWorkstream(w._id); loadAll(); }} className="px-2.5 py-1 bg-[var(--primary)] text-white text-xs rounded">
                                            Publish to Client
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
