import { useEffect, useState, useCallback } from "react";
import {
    fetchLeadCounselDashboard,
    fetchExternalOrganisations,
    createExternalOrganisation,
    inviteExternalUser,
    listExternalInvitations,
    approveExternalNomination,
    nominateExternalMember,
    createWorkstream,
    publishWorkstream,
    addWorkstreamMilestone,
    updateWorkstreamMilestone,
    updateWorkstreamFees,
    addWorkstreamCoordinationMeeting,
    offboardCollaborativeMandate,
    exportMandateCloseout,
    reviewDocument,
    publishDocumentToClient,
    postScopedMessage,
    fetchCommunications,
    updateMatter,
} from "../api";
import { getSession } from "../auth";

interface Props {
    matter: any;
    docsList: any[];
    onRefreshMatter: () => Promise<void>;
}

export default function CollaborativeMandateTab({ matter, docsList, onRefreshMatter }: Props) {
    const session = getSession();
    const isExternal = session?.role === "external_partner" || session?.role === "external_adviser";
    const isLeadOrAdmin = !isExternal && session?.role !== "auditor" && session?.role !== "client";

    const [dashboard, setDashboard] = useState<any>(null);
    const [orgs, setOrgs] = useState<any[]>([]);
    const [invitations, setInvitations] = useState<any[]>([]);
    const [messages, setMessages] = useState<any[]>([]);
    const [offboardNotice, setOffboardNotice] = useState<string>("");

    const [wsForm, setWsForm] = useState({ title: "", organisationId: "", jurisdiction: "Nigeria", phase: "execution", budgetAmount: 0, feeModel: "fixed" });
    const [msgForm, setMsgForm] = useState({ channelScope: isExternal ? "joint_legal_team" : "internal_stalwart", subject: "", body: "" });
    const [nomForm, setNomForm] = useState({ email: "", firstName: "", lastName: "" });
    const [newOrgForm, setNewOrgForm] = useState({ name: "", organisationType: "law_firm", jurisdiction: "Nigeria", contactEmail: "", conflictCleared: true });
    const [showNewOrg, setShowNewOrg] = useState(false);
    const [inviteCollabForm, setInviteCollabForm] = useState({ organisationId: "", email: "", firstName: "", lastName: "", role: "external_partner", inviteExpiryHours: 72 });
    const [inviteBanner, setInviteBanner] = useState("");

    const matterId = matter?._id || matter?.id;

    const loadAll = useCallback(async () => {
        if (!matterId) return;
        const [dash, extOrgs, invs, msgs] = await Promise.all([
            fetchLeadCounselDashboard(matterId).catch(() => null),
            isLeadOrAdmin ? fetchExternalOrganisations().catch(() => []) : Promise.resolve([]),
            isLeadOrAdmin ? listExternalInvitations().catch(() => []) : Promise.resolve([]),
            fetchCommunications({ matterId }).catch(() => []),
        ]);
        setDashboard(dash);
        setOrgs(Array.isArray(extOrgs) ? extOrgs : []);
        setInvitations(Array.isArray(invs) ? invs.filter((i: any) => (i.assignedMatterIds || []).map(String).includes(String(matterId))) : []);
        setMessages(Array.isArray(msgs) ? msgs : []);
    }, [matterId, isLeadOrAdmin]);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const workstreams = dashboard?.workstreams || [];

    return (
        <div className="space-y-6">
            {/* Engagement Mode & Lead Counsel Summary */}
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="font-serif text-xl font-semibold text-[var(--foreground)]">
                            Collaborative Mandate &amp; External Counsel Workspace
                        </h2>
                        <p className="text-xs text-[var(--muted-foreground)] mt-1">
                            Multi-firm workstreams, default-private document review, isolated budgets, scoped channels, and mandate offboarding.
                        </p>
                    </div>
                    {isLeadOrAdmin && (
                        <div className="flex flex-wrap items-center gap-2">
                            <select
                                value={matter?.engagementMode || "internal"}
                                onChange={async e => {
                                    await updateMatter(matterId, { engagementMode: e.target.value });
                                    await onRefreshMatter();
                                }}
                                className="px-3 py-1.5 text-xs border rounded bg-[var(--background)] border-[var(--border)]"
                            >
                                <option value="internal">Internal Stalwart Engagement</option>
                                <option value="stalwart_led_collaborative">Stalwart-Led Collaborative</option>
                                <option value="external_led_collaborative">External-Led (Stalwart Participating)</option>
                            </select>
                            <button
                                type="button"
                                onClick={async () => {
                                    const data = await exportMandateCloseout(matterId);
                                    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement("a");
                                    a.href = url;
                                    a.download = `mandate-closeout-${matter.matterNumber || matterId}.json`;
                                    a.click();
                                    URL.revokeObjectURL(url);
                                }}
                                className="px-3 py-1.5 border border-[var(--border)] text-xs rounded hover:bg-[var(--muted)]"
                            >
                                Close-Out Export
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    if (!window.confirm("Revoke all external access and pending invitations for this mandate?")) return;
                                    const res = await offboardCollaborativeMandate(matterId);
                                    setOffboardNotice(res.notice);
                                    await loadAll();
                                }}
                                className="px-3 py-1.5 bg-red-600 text-white text-xs font-medium rounded hover:bg-red-700"
                            >
                                Close-Out &amp; Offboard
                            </button>
                        </div>
                    )}
                </div>

                {offboardNotice && (
                    <div className="p-3 rounded bg-amber-500/10 border border-amber-500/30 text-xs text-amber-600">
                        {offboardNotice}
                    </div>
                )}

                {dashboard && (
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                        <div className="p-3 rounded border border-[var(--border)] bg-[var(--background)]">
                            <div className="text-[11px] font-mono uppercase text-[var(--muted-foreground)]">Participating Firms</div>
                            <div className="text-xl font-serif font-bold mt-1">{dashboard.participatingOrganisationsCount}</div>
                        </div>
                        <div className="p-3 rounded border border-[var(--border)] bg-[var(--background)]">
                            <div className="text-[11px] font-mono uppercase text-[var(--muted-foreground)]">Workstreams</div>
                            <div className="text-xl font-serif font-bold mt-1">{dashboard.workstreamCount}</div>
                        </div>
                        <div className="p-3 rounded border border-[var(--border)] bg-[var(--background)]">
                            <div className="text-[11px] font-mono uppercase text-[var(--muted-foreground)]">Milestones</div>
                            <div className="text-xl font-serif font-bold mt-1">{dashboard.milestones?.completed}/{dashboard.milestones?.total}</div>
                            <div className="text-[11px] text-red-500">{dashboard.milestones?.overdue || 0} Overdue</div>
                        </div>
                        <div className="p-3 rounded border border-[var(--border)] bg-[var(--background)]">
                            <div className="text-[11px] font-mono uppercase text-[var(--muted-foreground)]">Total Budget</div>
                            <div className="text-xl font-serif font-bold mt-1">₦{(dashboard.financials?.totalBudget || 0).toLocaleString()}</div>
                        </div>
                        <div className="p-3 rounded border border-[var(--border)] bg-[var(--background)]">
                            <div className="text-[11px] font-mono uppercase text-[var(--muted-foreground)]">Billed / Paid</div>
                            <div className="text-xl font-serif font-bold mt-1">₦{(dashboard.financials?.totalBilled || 0).toLocaleString()}</div>
                            <div className="text-[11px] text-green-600">Paid: ₦{(dashboard.financials?.totalPaid || 0).toLocaleString()}</div>
                        </div>
                    </div>
                )}
            </div>

            {/* Workstreams & Master Workplan */}
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-4">
                <h3 className="font-serif text-lg font-medium">Master Workplan, Milestones, Meetings &amp; Firm Budgets</h3>
                {isLeadOrAdmin && (
                    <form
                        onSubmit={async e => {
                            e.preventDefault();
                            await createWorkstream({ ...wsForm, engagementId: matterId });
                            setWsForm(f => ({ ...f, title: "", budgetAmount: 0 }));
                            await loadAll();
                        }}
                        className="grid grid-cols-1 md:grid-cols-6 gap-2.5"
                    >
                        <input required placeholder="Workstream Title*" value={wsForm.title} onChange={e => setWsForm({ ...wsForm, title: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <select value={wsForm.organisationId} onChange={e => setWsForm({ ...wsForm, organisationId: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                            <option value="">Stalwart Internal</option>
                            {orgs.map(o => <option key={o._id} value={o._id}>{o.name}</option>)}
                        </select>
                        <input placeholder="Jurisdiction" value={wsForm.jurisdiction} onChange={e => setWsForm({ ...wsForm, jurisdiction: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <select value={wsForm.feeModel} onChange={e => setWsForm({ ...wsForm, feeModel: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                            <option value="fixed">Fixed Fee</option>
                            <option value="capped">Capped Fee</option>
                            <option value="hourly">Hourly</option>
                            <option value="milestone">Milestone</option>
                        </select>
                        <input type="number" placeholder="Budget" value={wsForm.budgetAmount} onChange={e => setWsForm({ ...wsForm, budgetAmount: Number(e.target.value) })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded">+ Add Workstream</button>
                    </form>
                )}

                <div className="space-y-3">
                    {workstreams.map((w: any) => (
                        <div key={w._id} className="border border-[var(--border)] rounded-lg p-4 space-y-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <div className="font-semibold text-sm">{w.title}</div>
                                    <div className="text-[var(--muted-foreground)]">
                                        {w.organisationId?.name || "Stalwart Internal"} • {w.jurisdiction || "Nigeria"} • {w.feeModel || "fixed"} • Budget: {w.currency} {(w.budgetAmount || 0).toLocaleString()} • Billed: {w.currency} {(w.amountBilled || 0).toLocaleString()} • Paid: {w.currency} {(w.paidAmount || 0).toLocaleString()}
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 font-bold uppercase">{w.publicationState}</span>
                                    <button type="button" onClick={async () => { const title = window.prompt("Milestone / Deliverable:"); const due = window.prompt("Due Date (YYYY-MM-DD):"); if (title) { await addWorkstreamMilestone(w._id, { title, dueDate: due || undefined }); await loadAll(); } }} className="px-2 py-1 border border-[var(--border)] rounded">+ Milestone</button>
                                    <button type="button" onClick={async () => { const billed = window.prompt("Amount Billed:", String(w.amountBilled || 0)); const paid = window.prompt("Amount Paid:", String(w.paidAmount || 0)); const hrs = window.prompt("Timesheet Hours:", String(w.timesheetHours || 0)); if (billed !== null) { await updateWorkstreamFees(w._id, { amountBilled: Number(billed), paidAmount: Number(paid), timesheetHours: Number(hrs) }); await loadAll(); } }} className="px-2 py-1 border border-[var(--border)] rounded">Fees / Hours</button>
                                    <button type="button" onClick={async () => { const title = window.prompt("Coordination Meeting Title:"); const tz = window.prompt("Timezone:", "Africa/Lagos (WAT)"); const action = window.prompt("Action Item (auto-creates Task, optional):"); if (title) { await addWorkstreamCoordinationMeeting(w._id, { title, timezone: tz || "WAT", actionItemTitle: action || undefined }); await loadAll(); } }} className="px-2 py-1 border border-[var(--border)] rounded">+ Coord Meeting</button>
                                    {isLeadOrAdmin && w.publicationState !== "client_published" && (
                                        <button type="button" onClick={async () => { await publishWorkstream(w._id); await loadAll(); }} className="px-2 py-1 bg-[var(--primary)] text-white rounded">Publish to Client</button>
                                    )}
                                </div>
                            </div>

                            {(w.milestones || []).length > 0 && (
                                <div className="space-y-1 pt-2 border-t border-[var(--border)]">
                                    {w.milestones.map((m: any, idx: number) => (
                                        <div key={idx} className="flex items-center justify-between bg-[var(--muted)]/30 p-2 rounded">
                                            <span>{m.title} {m.dueDate ? `(${new Date(m.dueDate).toLocaleDateString()})` : ""}</span>
                                            <button type="button" onClick={async () => { await updateWorkstreamMilestone(w._id, idx, { status: m.status === "completed" ? "pending" : "completed", acceptanceMet: m.status !== "completed" }); await loadAll(); }} className="underline">
                                                {m.status}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Document Review & Publication Control */}
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-3">
                <h3 className="font-serif text-lg font-medium">Document Review &amp; Client Publication Control</h3>
                <p className="text-xs text-[var(--muted-foreground)]">Workstream and external uploads default to private until Lead Counsel publishes to client.</p>
                <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded">
                    {docsList.slice(0, 10).map((d: any) => (
                        <div key={d._id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div>
                                <div className="font-medium">{d.name}</div>
                                <div className="text-[var(--muted-foreground)]">Publication: <strong>{d.publicationState || "client_published"}</strong> • Review: {d.reviewStatus || "draft"}</div>
                            </div>
                            <div className="flex gap-1.5">
                                {isLeadOrAdmin && (
                                    <>
                                        <button type="button" onClick={async () => { const c = window.prompt("Return comment:"); await reviewDocument(d._id, "returned_for_correction", c || undefined); await onRefreshMatter(); }} className="px-2 py-1 border border-[var(--border)] rounded">Return</button>
                                        {d.publicationState !== "client_published" && (
                                            <button type="button" onClick={async () => { await publishDocumentToClient(d._id); await onRefreshMatter(); }} className="px-2 py-1 bg-[var(--primary)] text-white rounded">Publish to Client</button>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Scoped Channels & Nominations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-3">
                    <h3 className="font-serif text-lg font-medium">Scoped Channels ({messages.length})</h3>
                    <form
                        onSubmit={async e => {
                            e.preventDefault();
                            await postScopedMessage({
                                matterId,
                                channelScope: msgForm.channelScope,
                                subject: msgForm.subject,
                                body: msgForm.body,
                                channel: "chat",
                            });
                            setMsgForm(f => ({ ...f, subject: "", body: "" }));
                            await loadAll();
                        }}
                        className="space-y-2"
                    >
                        <select value={msgForm.channelScope} onChange={e => setMsgForm({ ...msgForm, channelScope: e.target.value })} className="w-full px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]">
                            {!isExternal && <option value="internal_stalwart">Internal Stalwart Only</option>}
                            <option value="joint_legal_team">Joint Legal Team</option>
                            <option value="workstream">Workstream Channel</option>
                            <option value="client_shared">Client-Shared Channel</option>
                        </select>
                        <input required placeholder="Subject*" value={msgForm.subject} onChange={e => setMsgForm({ ...msgForm, subject: e.target.value })} className="w-full px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <textarea required rows={2} placeholder="Message*" value={msgForm.body} onChange={e => setMsgForm({ ...msgForm, body: e.target.value })} className="w-full px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                        <button type="submit" className="px-3 py-1.5 bg-[var(--primary)] text-white text-xs rounded">Send to Channel</button>
                    </form>
                    <div className="divide-y divide-[var(--border)] max-h-48 overflow-y-auto">
                        {messages.slice(0, 6).map((m: any) => (
                            <div key={m._id} className="py-2 text-xs">
                                <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-[var(--muted)] mr-2">{m.channelScope || "client_shared"}</span>
                                <span className="font-medium">{m.subject || m.body}</span>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif text-lg font-medium">Collaborators &amp; External Counsel</h3>
                        {isLeadOrAdmin && (
                            <button
                                type="button"
                                onClick={() => setShowNewOrg(v => !v)}
                                className="px-2.5 py-1 border border-[var(--border)] text-xs rounded hover:bg-[var(--muted)]"
                            >
                                {showNewOrg ? "Cancel" : "+ New External Firm"}
                            </button>
                        )}
                    </div>

                    {inviteBanner && (
                        <div className="p-2.5 rounded bg-green-500/10 border border-green-500/30 text-xs text-green-600 break-all">
                            {inviteBanner}
                        </div>
                    )}

                    {isLeadOrAdmin && showNewOrg && (
                        <form
                            onSubmit={async e => {
                                e.preventDefault();
                                if (!newOrgForm.name.trim()) return;
                                const created = await createExternalOrganisation(newOrgForm);
                                setOrgs(prev => [created, ...prev]);
                                setInviteCollabForm(f => ({ ...f, organisationId: created._id }));
                                setNewOrgForm({ name: "", organisationType: "law_firm", jurisdiction: "Nigeria", contactEmail: "", conflictCleared: true });
                                setShowNewOrg(false);
                            }}
                            className="p-3 rounded border border-[var(--border)] bg-[var(--background)] space-y-2"
                        >
                            <div className="text-[11px] font-mono uppercase text-[var(--muted-foreground)]">Register External Organisation</div>
                            <input required placeholder="Firm / Adviser Name*" value={newOrgForm.name} onChange={e => setNewOrgForm({ ...newOrgForm, name: e.target.value })} className="w-full px-3 py-1.5 text-xs border rounded bg-[var(--card)] border-[var(--border)]" />
                            <div className="grid grid-cols-2 gap-2">
                                <select value={newOrgForm.organisationType} onChange={e => setNewOrgForm({ ...newOrgForm, organisationType: e.target.value })} className="px-2 py-1.5 text-xs border rounded bg-[var(--card)] border-[var(--border)]">
                                    <option value="law_firm">Law Firm</option>
                                    <option value="individual_counsel">Individual Counsel</option>
                                    <option value="tax_financial_adviser">Tax / Financial Adviser</option>
                                    <option value="technical_consultant">Technical Consultant</option>
                                    <option value="investigator">Investigator</option>
                                </select>
                                <input placeholder="Jurisdiction" value={newOrgForm.jurisdiction} onChange={e => setNewOrgForm({ ...newOrgForm, jurisdiction: e.target.value })} className="px-2 py-1.5 text-xs border rounded bg-[var(--card)] border-[var(--border)]" />
                            </div>
                            <button type="submit" className="px-3 py-1.5 bg-[var(--primary)] text-white text-xs rounded">Save Organisation</button>
                        </form>
                    )}

                    {isLeadOrAdmin && (
                        <form
                            onSubmit={async e => {
                                e.preventDefault();
                                const targetOrgId = inviteCollabForm.organisationId || orgs[0]?._id;
                                if (!targetOrgId || !inviteCollabForm.email) return;
                                const res = await inviteExternalUser(targetOrgId, {
                                    email: inviteCollabForm.email,
                                    firstName: inviteCollabForm.firstName,
                                    lastName: inviteCollabForm.lastName,
                                    role: inviteCollabForm.role,
                                    inviteExpiryHours: inviteCollabForm.inviteExpiryHours,
                                    assignedMatterIds: [matterId],
                                });
                                setInviteBanner(`Collaborator invited! Invite link: ${res.inviteUrl}`);
                                setInviteCollabForm(f => ({ ...f, email: "", firstName: "", lastName: "" }));
                                await loadAll();
                            }}
                            className="space-y-2 p-3 rounded border border-[var(--border)] bg-[var(--background)]"
                        >
                            <div className="text-[11px] font-mono uppercase text-[var(--muted-foreground)]">Add / Invite Collaborator to Mandate</div>
                            <select
                                required
                                value={inviteCollabForm.organisationId || orgs[0]?._id || ""}
                                onChange={e => setInviteCollabForm({ ...inviteCollabForm, organisationId: e.target.value })}
                                className="w-full px-3 py-1.5 text-xs border rounded bg-[var(--card)] border-[var(--border)]"
                            >
                                {orgs.length === 0 ? (
                                    <option value="">Click "+ New External Firm" above first</option>
                                ) : (
                                    orgs.filter(o => o.status === "active").map(o => (
                                        <option key={o._id} value={o._id}>{o.name} ({o.jurisdiction})</option>
                                    ))
                                )}
                            </select>
                            <div className="grid grid-cols-2 gap-2">
                                <input required type="email" placeholder="Collaborator Email*" value={inviteCollabForm.email} onChange={e => setInviteCollabForm({ ...inviteCollabForm, email: e.target.value })} className="px-2.5 py-1.5 text-xs border rounded bg-[var(--card)] border-[var(--border)]" />
                                <select value={inviteCollabForm.role} onChange={e => setInviteCollabForm({ ...inviteCollabForm, role: e.target.value })} className="px-2.5 py-1.5 text-xs border rounded bg-[var(--card)] border-[var(--border)]">
                                    <option value="external_partner">External Partner</option>
                                    <option value="external_adviser">External Adviser</option>
                                    <option value="auditor">Auditor (Read-Only)</option>
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <input placeholder="First Name" value={inviteCollabForm.firstName} onChange={e => setInviteCollabForm({ ...inviteCollabForm, firstName: e.target.value })} className="px-2.5 py-1.5 text-xs border rounded bg-[var(--card)] border-[var(--border)]" />
                                <input placeholder="Last Name" value={inviteCollabForm.lastName} onChange={e => setInviteCollabForm({ ...inviteCollabForm, lastName: e.target.value })} className="px-2.5 py-1.5 text-xs border rounded bg-[var(--card)] border-[var(--border)]" />
                            </div>
                            <button type="submit" disabled={orgs.length === 0} className="px-3 py-1.5 bg-[var(--primary)] text-white text-xs rounded disabled:opacity-50">
                                + Add &amp; Send Invite
                            </button>
                        </form>
                    )}

                    {isExternal && (
                        <form
                            onSubmit={async e => {
                                e.preventDefault();
                                await nominateExternalMember({ ...nomForm, assignedMatterIds: [matterId] });
                                setNomForm({ email: "", firstName: "", lastName: "" });
                                alert("Nomination submitted for Stalwart Lead Counsel approval.");
                            }}
                            className="space-y-2"
                        >
                            <input required type="email" placeholder="Colleague Email*" value={nomForm.email} onChange={e => setNomForm({ ...nomForm, email: e.target.value })} className="w-full px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            <div className="grid grid-cols-2 gap-2">
                                <input placeholder="First Name" value={nomForm.firstName} onChange={e => setNomForm({ ...nomForm, firstName: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                                <input placeholder="Last Name" value={nomForm.lastName} onChange={e => setNomForm({ ...nomForm, lastName: e.target.value })} className="px-3 py-2 text-xs border rounded bg-[var(--background)] border-[var(--border)]" />
                            </div>
                            <button type="submit" className="px-3 py-1.5 bg-[var(--primary)] text-white text-xs rounded">Nominate for Approval</button>
                        </form>
                    )}
                    <div className="divide-y divide-[var(--border)]">
                        {invitations.length === 0 ? (
                            <p className="text-xs text-[var(--muted-foreground)]">No external invitations or nominations for this mandate.</p>
                        ) : invitations.map((inv: any) => (
                            <div key={inv._id} className="py-2 flex items-center justify-between text-xs">
                                <span>{inv.email} ({inv.approvalStatus || "approved"})</span>
                                {isLeadOrAdmin && inv.approvalStatus === "pending_approval" && (
                                    <button type="button" onClick={async () => { const res = await approveExternalNomination(inv._id); alert(`Approved! Invite URL: ${res.inviteUrl}`); await loadAll(); }} className="px-2 py-1 bg-[var(--primary)] text-white rounded">Approve</button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
