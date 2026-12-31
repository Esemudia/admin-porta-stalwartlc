import { useEffect, useState } from "react";
import {
    fetchEntities,
    fetchRisks,
    createRisk,
    fetchExecutiveSummary,
    exportComplianceReport,
    fetchRegulatoryUpdates,
    createRegulatoryUpdate,
    verifyAndActivateRule,
    fetchIntegrationsStatus,
} from "../../api";

export default function RiskExecutive() {
    const [entities, setEntities] = useState<any[]>([]);
    const [summary, setSummary] = useState<any>(null);
    const [risks, setRisks] = useState<any[]>([]);
    const [updates, setUpdates] = useState<any[]>([]);
    const [integrations, setIntegrations] = useState<any>(null);

    const [rForm, setRForm] = useState({ entityId: "", title: "", likelihood: 3, impact: 4, mitigation: "", dataConfidence: "verified" });
    const [uForm, setUForm] = useState({ title: "", jurisdiction: "Nigeria", authority: "CAC / NUPRC", summary: "" });

    const loadAll = async () => {
        const [ents, sum, rks, upds, ints] = await Promise.all([
            fetchEntities().catch(() => []),
            fetchExecutiveSummary().catch(() => null),
            fetchRisks().catch(() => []),
            fetchRegulatoryUpdates().catch(() => []),
            fetchIntegrationsStatus().catch(() => null),
        ]);
        setEntities(ents || []);
        setSummary(sum);
        setRisks(rks || []);
        setUpdates(upds || []);
        setIntegrations(ints);
        if (ents?.length && !rForm.entityId) setRForm(f => ({ ...f, entityId: ents[0]._id }));
    };

    useEffect(() => {
        loadAll();
    }, []);

    const handleDownloadReport = async () => {
        const report = await exportComplianceReport();
        const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `stalwart-compliance-report-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="font-serif text-3xl font-semibold text-[var(--foreground)]">Executive Risk &amp; Regulatory Intelligence</h1>
                    <p className="text-sm text-[var(--muted-foreground)] mt-1">
                        Consolidated portfolio health, risk register, verified vs. client-supplied reports, and regulatory rule activation.
                    </p>
                </div>
                <button onClick={handleDownloadReport} className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">
                    Export Compliance Report
                </button>
            </div>

            {summary && (
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4"><div className="text-xs text-[var(--muted-foreground)]">Entities</div><div className="text-2xl font-serif font-bold mt-1">{summary.entitiesCount}</div></div>
                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4"><div className="text-xs text-[var(--muted-foreground)]">Overdue Obligations</div><div className="text-2xl font-serif font-bold text-red-500 mt-1">{summary.obligations?.overdue || 0}</div></div>
                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4"><div className="text-xs text-[var(--muted-foreground)]">Expiring Licences (90d)</div><div className="text-2xl font-serif font-bold text-amber-500 mt-1">{summary.licences?.expiringSoon || 0}</div></div>
                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4"><div className="text-xs text-[var(--muted-foreground)]">Contracts in Default</div><div className="text-2xl font-serif font-bold text-red-500 mt-1">{summary.contracts?.inDefault || 0}</div></div>
                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4"><div className="text-xs text-[var(--muted-foreground)]">High / Critical Risks</div><div className="text-2xl font-serif font-bold mt-1">{summary.risks?.criticalOrHigh || 0}</div></div>
                </div>
            )}

            {/* Risk Register */}
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-5 space-y-4">
                <h2 className="font-serif text-lg font-medium">Risk Register</h2>
                <form
                    onSubmit={async e => {
                        e.preventDefault();
                        await createRisk(rForm);
                        setRForm(f => ({ ...f, title: "", mitigation: "" }));
                        loadAll();
                    }}
                    className="grid grid-cols-1 md:grid-cols-6 gap-3"
                >
                    <select value={rForm.entityId} onChange={e => setRForm({ ...rForm, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                        {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                    </select>
                    <input required placeholder="Risk Title*" value={rForm.title} onChange={e => setRForm({ ...rForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <input type="number" min={1} max={5} placeholder="Likelihood (1-5)" value={rForm.likelihood} onChange={e => setRForm({ ...rForm, likelihood: Number(e.target.value) })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <input type="number" min={1} max={5} placeholder="Impact (1-5)" value={rForm.impact} onChange={e => setRForm({ ...rForm, impact: Number(e.target.value) })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <select value={rForm.dataConfidence} onChange={e => setRForm({ ...rForm, dataConfidence: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                        <option value="verified">Verified (Stalwart)</option>
                        <option value="client_supplied">Client-Supplied</option>
                    </select>
                    <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Log Risk</button>
                </form>

                <div className="divide-y divide-[var(--border)]">
                    {risks.map(r => (
                        <div key={r._id} className="py-3 flex items-center justify-between text-xs">
                            <div>
                                <div className="font-medium text-sm">{r.title}</div>
                                <div className="text-[var(--muted-foreground)]">{r.entityId?.name} • {r.dataConfidence === "client_supplied" ? "Client-Supplied" : "Verified"}</div>
                            </div>
                            <span className={`px-2 py-0.5 rounded uppercase font-bold ${["critical", "high"].includes(r.rating) ? "bg-red-500/15 text-red-500" : "bg-amber-500/15 text-amber-600"}`}>{r.rating}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Phase 5: Regulatory Intelligence & Integrations */}
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-5 space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="font-serif text-lg font-medium">Regulatory Intelligence &amp; Integrations</h2>
                    {integrations && (
                        <span className="text-xs text-[var(--muted-foreground)]">
                            iCal Feed: Active • WhatsApp: {integrations.whatsappWebhook?.enabled ? "Connected" : "Webhook Ready"}
                        </span>
                    )}
                </div>

                <form
                    onSubmit={async e => {
                        e.preventDefault();
                        await createRegulatoryUpdate(uForm);
                        setUForm(f => ({ ...f, title: "", summary: "" }));
                        loadAll();
                    }}
                    className="grid grid-cols-1 md:grid-cols-4 gap-3"
                >
                    <input required placeholder="Law / Circular Title*" value={uForm.title} onChange={e => setUForm({ ...uForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <input placeholder="Authority" value={uForm.authority} onChange={e => setUForm({ ...uForm, authority: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <input required placeholder="Impact Summary*" value={uForm.summary} onChange={e => setUForm({ ...uForm, summary: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                    <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Log Regulatory Change</button>
                </form>

                <div className="divide-y divide-[var(--border)]">
                    {updates.map(u => (
                        <div key={u._id} className="py-3 flex items-center justify-between gap-4 text-xs">
                            <div>
                                <div className="font-medium text-sm">{u.title}</div>
                                <div className="text-[var(--muted-foreground)]">{u.authority} ({u.jurisdiction}) — {u.summary}</div>
                            </div>
                            {u.verificationStatus === "rule_activated" ? (
                                <span className="px-2 py-0.5 rounded bg-green-500/15 text-green-600 font-bold uppercase">Rule Activated</span>
                            ) : (
                                <button onClick={async () => { await verifyAndActivateRule(u._id); loadAll(); }} className="px-3 py-1 bg-[var(--primary)] text-white rounded font-medium">
                                    Verify &amp; Activate Rule
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
