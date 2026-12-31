import { useEffect, useState } from "react";
import {
    fetchEntities,
    fetchObligations,
    createObligation,
    extendObligation,
    closeObligation,
    fetchRegulators,
} from "../../api";

export default function Obligations() {
    const [entities, setEntities] = useState<any[]>([]);
    const [regulators, setRegulators] = useState<any[]>([]);
    const [obligations, setObligations] = useState<any[]>([]);
    const [form, setForm] = useState({ entityId: "", title: "", sourceType: "statute", legalDeadline: "", regulatorId: "" });
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

    const loadAll = async () => {
        setLoading(true);
        try {
            const [ents, regs, obs] = await Promise.all([
                fetchEntities().catch(() => []),
                fetchRegulators().catch(() => []),
                fetchObligations().catch(() => []),
            ]);
            setEntities(ents || []);
            setRegulators(regs || []);
            setObligations(obs || []);
            if (ents?.length && !form.entityId) {
                setForm(f => ({ ...f, entityId: ents[0]._id }));
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAll();
    }, []);

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-10">
            <div>
                <h1 className="font-serif text-3xl font-semibold text-[var(--foreground)]">Compliance Obligations &amp; Deadlines</h1>
                <p className="text-sm text-[var(--muted-foreground)] mt-1">
                    Track statutory, regulatory, licence, and contract deadlines with original-deadline retention and evidence-gated closure.
                </p>
            </div>

            {error && <div className="p-3 rounded bg-red-500/10 border border-red-500/30 text-xs text-red-500">{error}</div>}

            <form
                onSubmit={async e => {
                    e.preventDefault();
                    setError("");
                    await createObligation(form);
                    setForm(f => ({ ...f, title: "", legalDeadline: "" }));
                    loadAll();
                }}
                className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4 grid grid-cols-1 md:grid-cols-5 gap-3"
            >
                <select value={form.entityId} onChange={e => setForm({ ...form, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                    {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                </select>
                <input required placeholder="Obligation Title*" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                <select value={form.regulatorId} onChange={e => setForm({ ...form, regulatorId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                    <option value="">Regulator (Optional)</option>
                    {regulators.map(r => <option key={r._id} value={r._id}>{r.name}</option>)}
                </select>
                <input required type="date" value={form.legalDeadline} onChange={e => setForm({ ...form, legalDeadline: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Add Obligation</button>
            </form>

            {loading ? (
                <div className="p-8 text-center text-sm text-[var(--muted-foreground)]">Loading obligations...</div>
            ) : (
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg divide-y divide-[var(--border)]">
                    {obligations.map(ob => (
                        <div key={ob._id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <div className="font-medium text-sm text-[var(--foreground)]">{ob.title}</div>
                                <div className="text-xs text-[var(--muted-foreground)] mt-0.5">
                                    {ob.entityId?.name || "Entity"} • Legal Deadline: {new Date(ob.legalDeadline).toLocaleDateString()}
                                    {ob.originalDeadline && new Date(ob.originalDeadline).getTime() !== new Date(ob.legalDeadline).getTime() && (
                                        <span className="ml-2 text-amber-600">(Original: {new Date(ob.originalDeadline).toLocaleDateString()})</span>
                                    )}
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${ob.status === "completed" ? "bg-green-500/15 text-green-600" : ob.status === "overdue" ? "bg-red-500/15 text-red-500" : "bg-amber-500/15 text-amber-600"}`}>
                                    {ob.status}
                                </span>
                                {ob.status !== "completed" && (
                                    <>
                                        <button
                                            onClick={async () => {
                                                const nextDate = window.prompt("New deadline (YYYY-MM-DD):");
                                                const reason = window.prompt("Reason for extension:");
                                                if (nextDate && reason) {
                                                    await extendObligation(ob._id, nextDate, reason);
                                                    loadAll();
                                                }
                                            }}
                                            className="px-2.5 py-1 border border-[var(--border)] text-xs rounded hover:bg-[var(--muted)]"
                                        >
                                            Extend
                                        </button>
                                        <button
                                            onClick={async () => {
                                                const docId = window.prompt("Enter supporting Evidence Document ID / Reference:");
                                                if (!docId) return;
                                                try {
                                                    await closeObligation(ob._id, [docId], "Closed with verified evidence");
                                                    loadAll();
                                                } catch (err: any) {
                                                    setError(err.message);
                                                }
                                            }}
                                            className="px-2.5 py-1 bg-[var(--primary)] text-white text-xs rounded"
                                        >
                                            Close w/ Evidence
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
