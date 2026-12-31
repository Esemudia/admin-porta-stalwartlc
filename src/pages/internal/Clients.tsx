import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { fetchClients, createClient, updateClient, deleteClient } from "../../api";
import { getSession } from "../../auth";
import { NIGERIAN_STATES } from "../../data";
import SendClientUpdateModal from "../../components/SendClientUpdateModal";

export default function ClientList() {
    const session = getSession();
    const isLawyer = session?.role === "lawyer";
    const isAdmin = session?.role === "super_admin" || session?.role === "exec_secretary";
    const isSuperAdmin = session?.role === "super_admin";
    const canAddClient = session?.role !== "lawyer";

    const [searchTerm, setSearchTerm] = useState("");
    const [clientsList, setClientsList] = useState<any[]>([]);
    const [deleteClientTarget, setDeleteClientTarget] = useState<any | null>(null);
    const [deletingClient, setDeletingClient] = useState(false);
    const [isAdding, setIsAdding] = useState(false);
    const [loading, setLoading] = useState(true);
    const [updateModalOpen, setUpdateModalOpen] = useState(false);
    const [updateTargetClient, setUpdateTargetClient] = useState<any | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);

    // Form state
    const [formData, setFormData] = useState({
        type: "individual",
        firstName: "",
        lastName: "",
        companyName: "",
        email: "",
        phone: "",
        street: "",
        city: "",
        state: "",
        country: "Nigeria",
        repName: "",
        repEmail: "",
        repPhone: "",
        repPosition: ""
    });

    // Edit state
    const [editingClient, setEditingClient] = useState<any>(null);
    const [savingEdit, setSavingEdit] = useState(false);
    const [editError, setEditError] = useState("");
    const [editFormData, setEditFormData] = useState({
        type: "individual",
        firstName: "",
        lastName: "",
        companyName: "",
        email: "",
        phone: "",
        street: "",
        city: "",
        state: "",
        country: "Nigeria",
        status: "active",
        notes: "",
        repName: "",
        repEmail: "",
        repPhone: "",
        repPosition: ""
    });

    const handleOpenEdit = (c: any) => {
        setEditingClient(c);
        setEditFormData({
            type: c.type?.toLowerCase() || "individual",
            firstName: c.firstName || "",
            lastName: c.lastName || "",
            companyName: c.companyName || "",
            email: c.email || "",
            phone: c.phone || "",
            street: c.address?.street || "",
            city: c.address?.city || "",
            state: c.address?.state || "",
            country: c.address?.country || "Nigeria",
            status: c.status || "active",
            notes: c.notes || "",
            repName: c.representative?.name || "",
            repEmail: c.representative?.email || "",
            repPhone: c.representative?.phone || "",
            repPosition: c.representative?.position || ""
        });
        setEditError("");
    };

    const handleSaveEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingClient) return;
        setSavingEdit(true);
        setEditError("");

        try {
            const payload: any = {
                type: editFormData.type.toLowerCase(),
                email: editFormData.email,
                phone: editFormData.phone,
                status: editFormData.status,
                notes: editFormData.notes,
                address: {
                    street: editFormData.street.trim(),
                    city: editFormData.city.trim(),
                    state: editFormData.state.trim(),
                    country: editFormData.country.trim()
                }
            };

            if (editFormData.type === 'corporate') {
                payload.companyName = editFormData.companyName;
                payload.representative = {
                    name: editFormData.repName,
                    email: editFormData.repEmail,
                    phone: editFormData.repPhone,
                    position: editFormData.repPosition
                };
            } else {
                payload.firstName = editFormData.firstName;
                payload.lastName = editFormData.lastName;
            }

            const res = await updateClient(editingClient._id || editingClient.id, payload);
            if (res && (res.error || (res.statusCode && res.statusCode >= 400))) {
                throw new Error(res.message || res.error || "Failed to update client");
            }

            setClientsList(prev => prev.map(cl => (cl._id === editingClient._id ? { ...cl, ...payload } : cl)));
            setEditingClient(null);
        } catch (err: any) {
            console.error(err);
            setEditError(err.message || "Failed to update client details");
        } finally {
            setSavingEdit(false);
        }
    };

    useEffect(() => {
        async function load() {
            try {
                const c = await fetchClients();
                setClientsList(c);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, []);

    const handleAddClient = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isLawyer) {
            alert("Lawyers do not have permission to register new clients. Please contact firm administration or front desk.");
            return;
        }

        try {
            const payload: any = {
                clientNumber: `SLC-CL-00${clientsList.length + 10}`,
                type: formData.type.toLowerCase(),
                email: formData.email,
                phone: formData.phone,
                address: {
                    street: formData.street.trim(),
                    city: formData.city.trim(),
                    state: formData.state.trim(),
                    country: formData.country.trim() || "Nigeria"
                }
            };

            if (formData.type === 'corporate') {
                payload.companyName = formData.companyName;
                payload.representative = {
                    name: formData.repName,
                    email: formData.repEmail,
                    phone: formData.repPhone,
                    position: formData.repPosition
                };
            } else {
                payload.firstName = formData.firstName;
                payload.lastName = formData.lastName;
            }

            const res = await createClient(payload);
            if (res && (res.error || (res.statusCode && res.statusCode >= 400))) {
                throw new Error(res.message || res.error || "Failed to create client");
            }
            window.location.reload();
        } catch (e: any) {
            console.error(e);
            alert(e?.message || "Failed to create client.");
        }
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-10 relative">
            <div className="flex items-center justify-between">
                <div>
                    <div className="flex items-center gap-3">
                        <h1 className="font-serif text-3xl font-semibold text-[var(--foreground)]">Clients</h1>
                        {isLawyer && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/30">
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                Read Only
                            </span>
                        )}
                    </div>
                    <p className="text-sm text-[var(--muted-foreground)] mt-1">
                        {isLawyer
                            ? "View firm individual and corporate clients associated with matters."
                            : "Manage all firm individuals and corporate clients."}
                    </p>
                </div>
                <div className="flex items-center gap-2.5 flex-wrap">
                    {isAdmin && (
                        <button
                            type="button"
                            onClick={() => {
                                setUpdateTargetClient(null);
                                setUpdateModalOpen(true);
                            }}
                            className="px-4 py-2 border border-[var(--primary)] text-[var(--primary)] bg-[var(--card)] text-sm font-medium rounded shadow-sm hover:bg-[var(--primary)] hover:text-white transition-all flex items-center gap-1.5"
                        >
                            <span>📨</span> Send Client Update
                        </button>
                    )}
                    {canAddClient && (
                        <button
                            onClick={() => setIsAdding(true)}
                            className="px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 transition-all"
                        >
                            + New Client
                        </button>
                    )}
                </div>
            </div>

            {toastMsg && (
                <div className="p-3.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-medium flex items-center justify-between gap-2">
                    <span>✓ {toastMsg}</span>
                    <button onClick={() => setToastMsg(null)} className="text-xs underline">Dismiss</button>
                </div>
            )}

            {/* Send Client Update (Message + Email) Modal */}
            {updateModalOpen && (
                <SendClientUpdateModal
                    clients={clientsList}
                    initialClient={updateTargetClient}
                    onClose={() => {
                        setUpdateModalOpen(false);
                        setUpdateTargetClient(null);
                    }}
                    onSent={(res) => {
                        setToastMsg(res.message);
                        setTimeout(() => setToastMsg(null), 6000);
                    }}
                />
            )}

            {/* Modal */}
            {isAdding && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-[var(--card)] w-full max-w-lg rounded-lg shadow-xl p-6 border border-[var(--border)] max-h-[90vh] overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
                        <h2 className="text-xl font-serif font-semibold mb-4 text-[var(--foreground)]">Register New Client</h2>
                        <form onSubmit={handleAddClient} className="space-y-4">

                            <div>
                                <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Entity Type</label>
                                <select value={formData.type} onChange={e => setFormData({ ...formData, type: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]">
                                    <option value="individual">Individual</option>
                                    <option value="corporate">Corporate</option>
                                </select>
                            </div>

                            {formData.type === 'individual' ? (
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">First Name</label>
                                        <input required value={formData.firstName} onChange={e => setFormData({ ...formData, firstName: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Last Name</label>
                                        <input required value={formData.lastName} onChange={e => setFormData({ ...formData, lastName: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" />
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Company Name</label>
                                    <input required value={formData.companyName} onChange={e => setFormData({ ...formData, companyName: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" />
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Primary Email</label>
                                    <input type="email" required value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Primary Phone</label>
                                    <input required value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" />
                                </div>
                            </div>

                            <div className="pt-3 border-t border-[var(--border)] space-y-3">
                                <h3 className="text-xs font-semibold text-[var(--primary)] uppercase tracking-wider">Physical Address</h3>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Street / Office Address *</label>
                                    <input
                                        required
                                        value={formData.street}
                                        onChange={e => setFormData({ ...formData, street: e.target.value })}
                                        placeholder="e.g. 29 Bende Street, Old Port Harcourt Township"
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">City</label>
                                        <input
                                            value={formData.city}
                                            onChange={e => setFormData({ ...formData, city: e.target.value })}
                                            placeholder="e.g. Port Harcourt"
                                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">State</label>
                                        <select
                                            value={formData.state}
                                            onChange={e => setFormData({ ...formData, state: e.target.value })}
                                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                                        >
                                            <option value="">Select State...</option>
                                            {NIGERIAN_STATES.map(st => (
                                                <option key={st} value={st}>{st}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Country</label>
                                        <input
                                            value={formData.country}
                                            onChange={e => setFormData({ ...formData, country: e.target.value })}
                                            placeholder="Nigeria"
                                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
                                        />
                                    </div>
                                </div>
                            </div>

                            {formData.type === 'corporate' && (
                                <div className="mt-6 pt-4 border-t border-[var(--border)] space-y-4">
                                    <h3 className="text-sm font-semibold text-[var(--primary)]">Representative Details</h3>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Representative Name</label>
                                        <input required value={formData.repName} onChange={e => setFormData({ ...formData, repName: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Rep Email</label>
                                            <input type="email" value={formData.repEmail} onChange={e => setFormData({ ...formData, repEmail: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Rep Phone</label>
                                            <input value={formData.repPhone} onChange={e => setFormData({ ...formData, repPhone: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Position / Title</label>
                                        <input value={formData.repPosition} onChange={e => setFormData({ ...formData, repPosition: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)]" />
                                    </div>
                                </div>
                            )}

                            <div className="flex justify-end gap-3 pt-6">
                                <button type="button" onClick={() => setIsAdding(false)} className="px-4 py-2 border border-[var(--border)] text-sm font-medium rounded hover:bg-[var(--muted)]">Cancel</button>
                                <button type="submit" className="px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110">Register Client</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Modal */}
            {editingClient && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-[var(--card)] w-full max-w-lg rounded-lg shadow-xl p-6 border border-[var(--border)] max-h-[90vh] overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
                        <div className="flex items-center justify-between pb-3 border-b border-[var(--border)] mb-4">
                            <div>
                                <h2 className="text-xl font-serif font-semibold text-[var(--foreground)]">Edit Client</h2>
                                <p className="text-xs text-[var(--muted-foreground)]">ID: {editingClient.clientNumber}</p>
                            </div>
                            <button onClick={() => setEditingClient(null)} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] text-2xl font-bold">&times;</button>
                        </div>

                        {editError && (
                            <div className="p-3 mb-4 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                                <span>⚠️</span>
                                <span>{editError}</span>
                            </div>
                        )}

                        <form onSubmit={handleSaveEdit} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Entity Type</label>
                                    <select value={editFormData.type} onChange={e => setEditFormData({ ...editFormData, type: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]">
                                        <option value="individual">Individual</option>
                                        <option value="corporate">Corporate</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Status</label>
                                    <select value={editFormData.status} onChange={e => setEditFormData({ ...editFormData, status: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] capitalize">
                                        <option value="active">Active</option>
                                        <option value="suspended">Suspended</option>
                                        <option value="archived">Archived</option>
                                    </select>
                                </div>
                            </div>

                            {editFormData.type === 'individual' ? (
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">First Name *</label>
                                        <input required value={editFormData.firstName} onChange={e => setEditFormData({ ...editFormData, firstName: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Last Name *</label>
                                        <input required value={editFormData.lastName} onChange={e => setEditFormData({ ...editFormData, lastName: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Company Name *</label>
                                    <input required value={editFormData.companyName} onChange={e => setEditFormData({ ...editFormData, companyName: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Primary Email *</label>
                                    <input type="email" required value={editFormData.email} onChange={e => setEditFormData({ ...editFormData, email: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Primary Phone</label>
                                    <input value={editFormData.phone} onChange={e => setEditFormData({ ...editFormData, phone: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] font-mono" />
                                </div>
                            </div>

                            <div className="pt-3 border-t border-[var(--border)] space-y-3">
                                <h3 className="text-xs font-semibold text-[var(--primary)] uppercase tracking-wider">Physical Address</h3>
                                <div>
                                    <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Street / Office Address</label>
                                    <input
                                        value={editFormData.street}
                                        onChange={e => setEditFormData({ ...editFormData, street: e.target.value })}
                                        placeholder="e.g. 29 Bende Street, Old Port Harcourt Township"
                                        className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">City</label>
                                        <input
                                            value={editFormData.city}
                                            onChange={e => setEditFormData({ ...editFormData, city: e.target.value })}
                                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">State</label>
                                        <select
                                            value={editFormData.state}
                                            onChange={e => setEditFormData({ ...editFormData, state: e.target.value })}
                                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                        >
                                            <option value="">Select State...</option>
                                            {NIGERIAN_STATES.map(st => (
                                                <option key={st} value={st}>{st}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Country</label>
                                        <input
                                            value={editFormData.country}
                                            onChange={e => setEditFormData({ ...editFormData, country: e.target.value })}
                                            className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                        />
                                    </div>
                                </div>
                            </div>

                            {editFormData.type === 'corporate' && (
                                <div className="mt-4 pt-4 border-t border-[var(--border)] space-y-4">
                                    <h3 className="text-xs font-semibold text-[var(--primary)] uppercase tracking-wider">Representative Details</h3>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Representative Name</label>
                                        <input value={editFormData.repName} onChange={e => setEditFormData({ ...editFormData, repName: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Rep Email</label>
                                            <input type="email" value={editFormData.repEmail} onChange={e => setEditFormData({ ...editFormData, repEmail: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Rep Phone</label>
                                            <input value={editFormData.repPhone} onChange={e => setEditFormData({ ...editFormData, repPhone: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Position / Title</label>
                                        <input value={editFormData.repPosition} onChange={e => setEditFormData({ ...editFormData, repPosition: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)]" />
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">Notes</label>
                                <textarea rows={2} value={editFormData.notes} onChange={e => setEditFormData({ ...editFormData, notes: e.target.value })} className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm outline-none focus:border-[var(--primary)] text-[var(--foreground)] resize-none" />
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border)]">
                                <button type="button" onClick={() => setEditingClient(null)} className="px-4 py-2 border border-[var(--border)] text-sm font-medium rounded hover:bg-[var(--muted)] text-[var(--foreground)]">Cancel</button>
                                <button type="submit" disabled={savingEdit} className="px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded shadow-sm hover:brightness-110 disabled:opacity-50">
                                    {savingEdit ? "Saving..." : "Save Changes"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Table */}
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm overflow-hidden mt-6">
                <div className="grid grid-cols-6 text-xs font-medium uppercase tracking-wider text-[var(--muted-foreground)] bg-[var(--muted)]/50 p-4 border-b border-[var(--border)]">
                    <div className="col-span-2">Client / Company Name</div>
                    <div>Type</div>
                    <div>Contact</div>
                    <div>ID Number</div>
                    <div className="text-right">Actions</div>
                </div>

                {loading ? (
                    <div className="p-8 text-center text-[var(--muted-foreground)] text-sm">Loading backend data...</div>
                ) : clientsList.length === 0 ? (
                    <div className="p-8 text-center text-[var(--muted-foreground)] text-sm">No clients found.</div>
                ) : (
                    clientsList
                        .filter((c: any) => {
                            const term = searchTerm.toLowerCase();
                            return (c.firstName || '').toLowerCase().includes(term) ||
                                (c.lastName || '').toLowerCase().includes(term) ||
                                (c.companyName || '').toLowerCase().includes(term) ||
                                (c.email || '').toLowerCase().includes(term) ||
                                (c.clientNumber || '').toLowerCase().includes(term);
                        })
                        .map((c: any, i: number) => (
                            <div key={c._id || i} className="grid grid-cols-6 text-sm p-4 border-b border-[var(--border)] items-center hover:bg-[var(--muted)]/30 transition-colors last:border-0">
                                <div className="col-span-2 font-medium text-[var(--foreground)]">
                                    {c.type?.toLowerCase() === 'corporate' ? (c.companyName || c.name || "Corporate Client") : `${c.firstName || ''} ${c.lastName || ''}`.trim()}
                                    {c.type?.toLowerCase() === 'corporate' && c.representative?.name && (
                                        <div className="text-xs text-[var(--muted-foreground)] font-normal mt-0.5">Rep: {c.representative.name}</div>
                                    )}
                                </div>
                                <div>
                                    <span className="text-xs px-2 py-1 bg-[var(--secondary)] text-[var(--secondary-foreground)] rounded font-mono capitalize">
                                        {c.type}
                                    </span>
                                </div>
                                <div className="min-w-0 pr-4">
                                    <div className="text-[var(--foreground)] truncate" title={c.email}>{c.email}</div>
                                    <div className="text-xs text-[var(--muted-foreground)] truncate mt-0.5 font-mono">{c.phone || 'No phone'}</div>
                                    {c.address && (c.address.street || c.address.city || c.address.state) && (
                                        <div className="text-[11px] text-[var(--muted-foreground)] truncate mt-0.5" title={[c.address.street, c.address.city, c.address.state, c.address.country].filter(Boolean).join(', ')}>
                                            📍 {[c.address.street, c.address.city, c.address.state].filter(Boolean).join(', ')}
                                        </div>
                                    )}
                                </div>
                                <div className="font-mono text-xs text-[var(--muted-foreground)]">{c.clientNumber}</div>
                                <div className="text-right flex items-center justify-end gap-3 text-xs">
                                    {isAdmin && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setUpdateTargetClient(c);
                                                setUpdateModalOpen(true);
                                            }}
                                            className="text-emerald-600 dark:text-emerald-400 font-medium hover:underline flex items-center gap-1"
                                            title="Send in-app message and email update to this client"
                                        >
                                            <span>📨</span> Update
                                        </button>
                                    )}
                                    {canAddClient && (
                                        <button
                                            type="button"
                                            onClick={() => handleOpenEdit(c)}
                                            className="text-[var(--primary)] font-medium hover:underline flex items-center gap-1"
                                        >
                                            <span>✏️</span> Edit
                                        </button>
                                    )}
                                    {isSuperAdmin && (
                                        <button
                                            type="button"
                                            onClick={() => setDeleteClientTarget(c)}
                                            className="text-red-500 hover:text-red-600 font-medium hover:underline flex items-center gap-1"
                                            title="Permanently delete client (Super Admin only)"
                                        >
                                            <span>🗑️</span> Delete
                                        </button>
                                    )}
                                    <Link to={`/internal/clients/${c._id || c.id}`} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] font-medium hover:underline">Profile</Link>
                                </div>
                            </div>
                        ))
                )}
            </div>

            {isSuperAdmin && deleteClientTarget && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-[var(--card)] w-full max-w-md rounded-xl shadow-2xl p-6 border border-[var(--border)] space-y-4">
                        <h2 className="text-lg font-serif font-semibold text-[var(--foreground)]">Permanently Delete Client?</h2>
                        <p className="text-sm text-[var(--muted-foreground)]">
                            Are you sure you want to delete{" "}
                            <strong className="text-[var(--foreground)]">
                                {deleteClientTarget.companyName || `${deleteClientTarget.firstName || ""} ${deleteClientTarget.lastName || ""}`.trim()}
                            </strong>
                            ? This action cannot be undone.
                        </p>
                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setDeleteClientTarget(null)}
                                disabled={deletingClient}
                                className="px-4 py-2 border border-[var(--border)] text-xs rounded hover:bg-[var(--muted)]"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deletingClient}
                                onClick={async () => {
                                    const cid = (deleteClientTarget._id || deleteClientTarget.id || "").toString();
                                    setDeletingClient(true);
                                    try {
                                        await deleteClient(cid);
                                        setClientsList(prev => prev.filter(item => (item._id || item.id) !== cid));
                                        setDeleteClientTarget(null);
                                        setToastMsg("Client permanently deleted.");
                                        setTimeout(() => setToastMsg(null), 5000);
                                    } catch (err: any) {
                                        alert(err.message || "Failed to delete client.");
                                    } finally {
                                        setDeletingClient(false);
                                    }
                                }}
                                className="px-4 py-2 bg-red-600 text-white text-xs font-medium rounded hover:bg-red-700 disabled:opacity-50"
                            >
                                {deletingClient ? "Deleting..." : "Yes, Delete Client"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
