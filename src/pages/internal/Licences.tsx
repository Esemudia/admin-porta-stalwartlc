import { useEffect, useState } from "react";
import { fetchEntities, fetchLicences, createLicence } from "../../api";

export default function Licences() {
    const [entities, setEntities] = useState<any[]>([]);
    const [licences, setLicences] = useState<any[]>([]);
    const [form, setForm] = useState({ entityId: "", instrumentType: "OML", title: "", referenceNumber: "", issuingAuthority: "NUPRC", expiryDate: "" });

    const loadAll = async () => {
        const [ents, lics] = await Promise.all([fetchEntities().catch(() => []), fetchLicences().catch(() => [])]);
        setEntities(ents || []);
        setLicences(lics || []);
        if (ents?.length && !form.entityId) setForm(f => ({ ...f, entityId: ents[0]._id }));
    };

    useEffect(() => {
        loadAll();
    }, []);

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-10">
            <div>
                <h1 className="font-serif text-3xl font-semibold text-[var(--foreground)]">Licences, Leases &amp; Permits</h1>
                <p className="text-sm text-[var(--muted-foreground)] mt-1">
                    Track OPL/OML, leases, and regulatory permits with distinct preparation, renewal application, and expiry milestones.
                </p>
            </div>

            <form
                onSubmit={async e => {
                    e.preventDefault();
                    await createLicence(form);
                    setForm(f => ({ ...f, title: "", referenceNumber: "", expiryDate: "" }));
                    loadAll();
                }}
                className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4 grid grid-cols-1 md:grid-cols-6 gap-3"
            >
                <select value={form.entityId} onChange={e => setForm({ ...form, entityId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                    {entities.map(ent => <option key={ent._id} value={ent._id}>{ent.name}</option>)}
                </select>
                <select value={form.instrumentType} onChange={e => setForm({ ...form, instrumentType: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                    <option value="OPL">OPL</option>
                    <option value="OML">OML</option>
                    <option value="lease">Lease</option>
                    <option value="permit">Permit</option>
                    <option value="approval">Approval</option>
                </select>
                <input required placeholder="Licence / Asset Title*" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                <input placeholder="Ref No." value={form.referenceNumber} onChange={e => setForm({ ...form, referenceNumber: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                <input required type="date" value={form.expiryDate} onChange={e => setForm({ ...form, expiryDate: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Register Licence</button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {licences.map(lic => (
                    <div key={lic._id} className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-5 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-mono font-bold text-[var(--primary)]">{lic.instrumentType} • {lic.referenceNumber || "N/A"}</span>
                            <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-blue-500/15 text-blue-600">{lic.status}</span>
                        </div>
                        <div className="font-serif text-lg font-semibold">{lic.title}</div>
                        <div className="text-xs text-[var(--muted-foreground)]">{lic.entityId?.name} • {lic.issuingAuthority}</div>
                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border)] text-[11px]">
                            <div><span className="text-[var(--muted-foreground)] block">Internal Prep</span>{lic.internalPrepDate ? new Date(lic.internalPrepDate).toLocaleDateString() : "—"}</div>
                            <div><span className="text-[var(--muted-foreground)] block">Renewal App</span>{lic.renewalApplicationDeadline ? new Date(lic.renewalApplicationDeadline).toLocaleDateString() : "—"}</div>
                            <div><span className="text-[var(--muted-foreground)] block">Expiry</span>{new Date(lic.expiryDate).toLocaleDateString()}</div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
