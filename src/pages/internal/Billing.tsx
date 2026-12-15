import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    fetchInvoices,
    createInvoice,
    updateInvoice,
    deleteInvoice,
    payInvoice,
    recordInvoicePartPayment,
    fetchClients,
    fetchMatters
} from "../../api";
import logo from "../../assets/logo.png";

interface InvoicePaymentEntry {
    amount: number;
    paidAt: string;
    method?: string;
    reference?: string;
    note?: string;
    recordedBy?: string;
}

interface InvoiceItem {
    _id: string;
    id?: string;
    invoiceNumber: string;
    clientId: any;
    caseId?: any;
    amount: number;
    amountPaid?: number;
    outstandingBalance?: number;
    payments?: InvoicePaymentEntry[];
    status: "paid" | "partial" | "pending" | "overdue";
    issuedDate: string;
    dueDate: string;
    description: string;
    createdAt?: string;
    updatedAt?: string;
}

const PRESET_DESCRIPTIONS = [
    "Retainer Agreement & Advisory Services",
    "Court Appearance & Representation Fee",
    "Drafting of Pleadings & Statutory Filings",
    "Corporate Due Diligence & Search Report",
    "Commercial Arbitration & Dispute Settlement",
    "Property Conveyancing & Title Perfection",
    "General Legal Consultation & Retainer"
];

export default function Billing() {
    const navigate = useNavigate();
    const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
    const [clients, setClients] = useState<any[]>([]);
    const [matters, setMatters] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // Filter & Search states
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "partial" | "paid" | "overdue">("all");
    const [clientFilter, setClientFilter] = useState<string>("all");
    const [sortBy, setSortBy] = useState<"newest" | "oldest" | "amount_desc" | "amount_asc" | "due_soon">("newest");
    const [currency, setCurrency] = useState<"NGN" | "USD">("NGN");

    // Modals
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [editingInvoice, setEditingInvoice] = useState<InvoiceItem | null>(null);
    const [viewingInvoice, setViewingInvoice] = useState<InvoiceItem | null>(null);
    const [partPayInvoice, setPartPayInvoice] = useState<InvoiceItem | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    // Part Payment Deduction Form State
    const [partPayForm, setPartPayForm] = useState({
        amount: "",
        method: "Bank Transfer",
        reference: "",
        paidAt: new Date().toISOString().split("T")[0],
        note: ""
    });

    // Form state
    const [formData, setFormData] = useState({
        invoiceNumber: "",
        clientId: "",
        caseId: "",
        amount: "",
        description: "",
        issuedDate: new Date().toISOString().split("T")[0],
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        status: "pending" as "paid" | "partial" | "pending" | "overdue"
    });

    const [submitting, setSubmitting] = useState(false);
    const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(null);

    const showToast = (text: string, type: "success" | "error" = "success") => {
        setToast({ text, type });
        setTimeout(() => setToast(null), 3500);
    };

    const loadData = async () => {
        setLoading(true);
        try {
            const [invData, clientData, matterData] = await Promise.all([
                fetchInvoices().catch(() => []),
                fetchClients().catch(() => []),
                fetchMatters().catch(() => [])
            ]);
            setInvoices(invData || []);
            setClients(clientData || []);
            setMatters(matterData || []);
        } catch (err) {
            console.error("Error loading billing data:", err);
            showToast("Failed to load invoice records.", "error");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                if (partPayInvoice) setPartPayInvoice(null);
                else if (viewingInvoice) setViewingInvoice(null);
                else if (isCreateOpen) setIsCreateOpen(false);
                else if (editingInvoice) setEditingInvoice(null);
                else if (deletingId) setDeletingId(null);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [partPayInvoice, viewingInvoice, isCreateOpen, editingInvoice, deletingId]);

    // Format currency
    const formatMoney = (val: number) => {
        return new Intl.NumberFormat(currency === "NGN" ? "en-NG" : "en-US", {
            style: "currency",
            currency: currency,
            maximumFractionDigits: 0
        }).format(val || 0);
    };

    // Client and matter lookups
    const getClientObj = (clientId: any) => {
        if (!clientId) return null;
        if (typeof clientId === "object" && (clientId.firstName || clientId.companyName || clientId.name)) return clientId;
        const idStr = typeof clientId === "object" ? clientId._id || clientId.id : clientId;
        return clients.find(c => c._id === idStr || c.id === idStr);
    };

    const getClientName = (clientId: any) => {
        const c = getClientObj(clientId);
        if (!c) return typeof clientId === "string" ? "External Client" : "Client";
        if (c.companyName) return c.companyName;
        if (c.firstName || c.lastName) return `${c.firstName || ""} ${c.lastName || ""}`.trim();
        return c.name || c.email || "Client";
    };

    const getMatterObj = (caseId: any) => {
        if (!caseId) return null;
        if (typeof caseId === "object" && (caseId.title || caseId.matterNumber)) return caseId;
        const idStr = typeof caseId === "object" ? caseId._id || caseId.id : caseId;
        return matters.find(m => m._id === idStr || m.id === idStr);
    };

    const getMatterName = (caseId: any) => {
        const m = getMatterObj(caseId);
        if (!m) return null;
        return m.title || m.matterNumber || "Legal Matter";
    };

    // Part-payment & outstanding fee calculations
    const getAmountPaid = (inv: InvoiceItem): number => {
        const total = Number(inv.amount) || 0;
        const paid = Number(inv.amountPaid) || 0;
        if (inv.status === "paid" && paid === 0 && total > 0) return total;
        return Math.min(total, Math.max(0, paid));
    };

    const getOutstandingBalance = (inv: InvoiceItem): number => {
        const total = Number(inv.amount) || 0;
        return Math.max(0, Number((total - getAmountPaid(inv)).toFixed(2)));
    };

    // Auto-check overdue & partial status on display
    const getEffectiveStatus = (inv: InvoiceItem): "paid" | "partial" | "pending" | "overdue" => {
        const paid = getAmountPaid(inv);
        const outstanding = getOutstandingBalance(inv);
        if (inv.status === "paid" || (Number(inv.amount) > 0 && outstanding <= 0)) return "paid";
        if (inv.dueDate && new Date(inv.dueDate) < new Date() && outstanding > 0) {
            return "overdue";
        }
        if (paid > 0 && outstanding > 0) return "partial";
        return (inv.status as any) || "pending";
    };

    // Calculations
    const totalGross = useMemo(() => invoices.reduce((sum, i) => sum + (Number(i.amount) || 0), 0), [invoices]);
    const totalCollected = useMemo(() => invoices.reduce((sum, i) => sum + getAmountPaid(i), 0), [invoices]);
    const totalPending = useMemo(
        () =>
            invoices
                .filter(i => {
                    const st = getEffectiveStatus(i);
                    return st === "pending" || st === "partial";
                })
                .reduce((sum, i) => sum + getOutstandingBalance(i), 0),
        [invoices]
    );
    const totalOverdue = useMemo(
        () => invoices.filter(i => getEffectiveStatus(i) === "overdue").reduce((sum, i) => sum + getOutstandingBalance(i), 0),
        [invoices]
    );
    const collectionRate = totalGross > 0 ? Math.round((totalCollected / totalGross) * 100) : 0;

    // Filtered & sorted invoices
    const filteredInvoices = useMemo(() => {
        return invoices.filter(inv => {
            const effStatus = getEffectiveStatus(inv);
            if (statusFilter !== "all" && effStatus !== statusFilter) return false;

            const clientObj = getClientObj(inv.clientId);
            const clientIdStr = clientObj?._id || clientObj?.id || (typeof inv.clientId === "string" ? inv.clientId : "");
            if (clientFilter !== "all" && clientIdStr !== clientFilter) return false;

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const invNum = (inv.invoiceNumber || "").toLowerCase();
                const desc = (inv.description || "").toLowerCase();
                const clName = getClientName(inv.clientId).toLowerCase();
                const mName = (getMatterName(inv.caseId) || "").toLowerCase();
                if (!invNum.includes(q) && !desc.includes(q) && !clName.includes(q) && !mName.includes(q)) {
                    return false;
                }
            }
            return true;
        }).sort((a, b) => {
            if (sortBy === "newest") {
                return new Date(b.createdAt || b.issuedDate || 0).getTime() - new Date(a.createdAt || a.issuedDate || 0).getTime();
            }
            if (sortBy === "oldest") {
                return new Date(a.createdAt || a.issuedDate || 0).getTime() - new Date(b.createdAt || b.issuedDate || 0).getTime();
            }
            if (sortBy === "amount_desc") {
                return (Number(b.amount) || 0) - (Number(a.amount) || 0);
            }
            if (sortBy === "amount_asc") {
                return (Number(a.amount) || 0) - (Number(b.amount) || 0);
            }
            if (sortBy === "due_soon") {
                return new Date(a.dueDate || 0).getTime() - new Date(b.dueDate || 0).getTime();
            }
            return 0;
        });
    }, [invoices, statusFilter, clientFilter, searchQuery, sortBy, clients, matters]);

    // Open create modal
    const handleOpenCreate = () => {
        const randomNum = Math.floor(10000 + Math.random() * 90000);
        setFormData({
            invoiceNumber: `INV-${randomNum}`,
            clientId: clients[0]?._id || "",
            caseId: matters[0]?._id || "",
            amount: "",
            description: "",
            issuedDate: new Date().toISOString().split("T")[0],
            dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
            status: "pending"
        });
        setIsCreateOpen(true);
    };

    // Open edit modal
    const handleOpenEdit = (inv: InvoiceItem) => {
        const clientObj = getClientObj(inv.clientId);
        const matterObj = getMatterObj(inv.caseId);
        setEditingInvoice(inv);
        setFormData({
            invoiceNumber: inv.invoiceNumber,
            clientId: clientObj?._id || clientObj?.id || (typeof inv.clientId === "string" ? inv.clientId : ""),
            caseId: matterObj?._id || matterObj?.id || (typeof inv.caseId === "string" ? inv.caseId : ""),
            amount: String(inv.amount || ""),
            description: inv.description || "",
            issuedDate: inv.issuedDate ? new Date(inv.issuedDate).toISOString().split("T")[0] : "",
            dueDate: inv.dueDate ? new Date(inv.dueDate).toISOString().split("T")[0] : "",
            status: inv.status
        });
    };

    // Submit Create
    const handleCreateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.amount || parseFloat(formData.amount) <= 0) {
            showToast("Please enter a valid invoice amount.", "error");
            return;
        }
        if (!formData.description.trim()) {
            showToast("Please provide a billing description.", "error");
            return;
        }

        setSubmitting(true);
        try {
            const payload = {
                invoiceNumber: formData.invoiceNumber.trim(),
                clientId: formData.clientId || undefined,
                caseId: formData.caseId || undefined,
                amount: parseFloat(formData.amount),
                description: formData.description.trim(),
                issuedDate: formData.issuedDate || new Date().toISOString(),
                dueDate: formData.dueDate,
                status: formData.status
            };

            await createInvoice(payload);
            showToast(`Invoice ${payload.invoiceNumber} created successfully.`);
            setIsCreateOpen(false);
            loadData();
        } catch (err: any) {
            console.error("Create invoice error:", err);
            showToast(err.message || "Failed to create invoice.", "error");
        } finally {
            setSubmitting(false);
        }
    };

    // Submit Edit
    const handleEditSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingInvoice) return;

        setSubmitting(true);
        try {
            const id = editingInvoice._id || editingInvoice.id;
            const payload = {
                invoiceNumber: formData.invoiceNumber.trim(),
                clientId: formData.clientId || undefined,
                caseId: formData.caseId || undefined,
                amount: parseFloat(formData.amount),
                description: formData.description.trim(),
                issuedDate: formData.issuedDate,
                dueDate: formData.dueDate,
                status: formData.status
            };

            await updateInvoice(id!, payload);
            showToast(`Invoice ${payload.invoiceNumber} updated successfully.`);
            setEditingInvoice(null);
            loadData();
        } catch (err: any) {
            console.error("Update invoice error:", err);
            showToast(err.message || "Failed to update invoice.", "error");
        } finally {
            setSubmitting(false);
        }
    };

    // Open Part Payment Modal
    const handleOpenPartPayment = (inv: InvoiceItem) => {
        setPartPayInvoice(inv);
        setPartPayForm({
            amount: "",
            method: "Bank Transfer",
            reference: "",
            paidAt: new Date().toISOString().split("T")[0],
            note: ""
        });
    };

    // Submit Part Payment Deduction
    const handlePartPaymentSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!partPayInvoice) return;

        const amt = parseFloat(partPayForm.amount);
        const outstanding = getOutstandingBalance(partPayInvoice);
        if (!Number.isFinite(amt) || amt <= 0) {
            showToast("Enter a valid part payment amount greater than 0.", "error");
            return;
        }
        if (amt > outstanding + 0.005) {
            showToast(`Part payment cannot exceed the outstanding balance (${formatMoney(outstanding)}).`, "error");
            return;
        }

        setSubmitting(true);
        try {
            const id = partPayInvoice._id || partPayInvoice.id;
            const res = await recordInvoicePartPayment(id!, {
                amount: amt,
                method: partPayForm.method,
                reference: partPayForm.reference.trim(),
                paidAt: partPayForm.paidAt,
                note: partPayForm.note.trim()
            });
            showToast(res?.message || `Part payment of ${formatMoney(amt)} deducted from outstanding fee.`);
            if (viewingInvoice && (viewingInvoice._id === id || viewingInvoice.id === id) && res?.invoice) {
                setViewingInvoice(res.invoice);
            }
            setPartPayInvoice(null);
            await loadData();
        } catch (err: any) {
            console.error("Part payment error:", err);
            showToast(err.message || "Failed to record part payment.", "error");
        } finally {
            setSubmitting(false);
        }
    };

    // Mark as paid
    const handleMarkPaid = async (inv: InvoiceItem) => {
        const id = inv._id || inv.id;
        try {
            const res = await payInvoice(id!);
            showToast(`Payment recorded for ${inv.invoiceNumber}.`);
            if (viewingInvoice && (viewingInvoice._id === id || viewingInvoice.id === id)) {
                setViewingInvoice(res?.invoice || { ...viewingInvoice, status: "paid", amountPaid: viewingInvoice.amount, outstandingBalance: 0 });
            }
            loadData();
        } catch (err: any) {
            console.error("Pay invoice error:", err);
            showToast(err.message || "Failed to process payment.", "error");
        }
    };

    // Delete invoice
    const handleDelete = async (id: string) => {
        try {
            await deleteInvoice(id);
            showToast("Invoice deleted successfully.");
            setDeletingId(null);
            loadData();
        } catch (err: any) {
            console.error("Delete invoice error:", err);
            showToast(err.message || "Failed to delete invoice.", "error");
        }
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8 pb-16 px-2 sm:px-4">
            {/* Toast Notification */}
            {toast && (
                <div
                    className={`fixed top-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-[70] px-4 py-3 rounded-lg shadow-xl text-xs sm:text-sm font-medium transition-all flex items-center gap-3 ${toast.type === "success"
                        ? "bg-emerald-800 text-white border border-emerald-600"
                        : "bg-rose-800 text-white border border-rose-600"
                        }`}
                >
                    <span className="shrink-0">{toast.type === "success" ? "✓" : "⚠️"}</span>
                    <span className="break-words">{toast.text}</span>
                </div>
            )}

            {/* Header Section */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--border)] pb-5 sm:pb-6">
                <div className="min-w-0">
                    <div className="flex items-start sm:items-center gap-3">
                        <span className="p-2 sm:p-2.5 bg-[var(--primary)] text-[var(--accent)] rounded-lg text-lg sm:text-xl shadow-inner shrink-0">
                            💳
                        </span>
                        <div className="min-w-0">
                            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--foreground)] tracking-tight leading-tight">
                                Billing &amp; Accounts Receivable
                            </h1>
                            <p className="text-xs sm:text-sm text-[var(--muted-foreground)] mt-0.5">
                                Manage trust ledgers, issue legal fee notes, and track disbursements.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 w-full lg:w-auto flex-wrap">
                    <button
                        type="button"
                        onClick={() => navigate("/internal/dashboard")}
                        className="px-3 py-2 bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] hover:border-rose-500/50 hover:text-rose-500 rounded-lg transition-all text-xs font-medium shadow-sm flex items-center gap-1.5"
                        title="Exit Billing & Invoices interface"
                    >
                        <span>←</span> Exit Invoices
                    </button>

                    {/* Currency toggle */}
                    <div className="flex items-center bg-[var(--card)] border border-[var(--border)] rounded-lg p-1 text-xs font-mono shadow-sm">
                        <button
                            onClick={() => setCurrency("NGN")}
                            className={`px-2.5 py-1 rounded transition-colors ${currency === "NGN"
                                ? "bg-[var(--primary)] text-white font-semibold"
                                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                                }`}
                        >
                            ₦ NGN
                        </button>
                        <button
                            onClick={() => setCurrency("USD")}
                            className={`px-2.5 py-1 rounded transition-colors ${currency === "USD"
                                ? "bg-[var(--primary)] text-white font-semibold"
                                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                                }`}
                        >
                            $ USD
                        </button>
                    </div>

                    <button
                        onClick={loadData}
                        title="Reload Invoices"
                        className="p-2 bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] rounded-lg hover:border-[var(--primary)] transition-all text-sm shadow-sm"
                    >
                        🔄
                    </button>

                    <button
                        onClick={handleOpenCreate}
                        className="flex-1 sm:flex-none justify-center px-4 py-2 bg-[var(--primary)] text-white text-xs sm:text-sm font-medium rounded-lg shadow-sm hover:brightness-110 active:scale-[0.98] transition-all flex items-center gap-2"
                    >
                        <span className="text-lg leading-none">+</span>
                        <span>Create Invoice</span>
                    </button>
                </div>
            </div>

            {/* Financial Overview Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Gross Billed */}
                <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between text-xs font-mono text-[var(--muted-foreground)] mb-2">
                        <span>TOTAL INVOICED</span>
                        <span className="text-[var(--primary)] font-bold">{invoices.length} inv.</span>
                    </div>
                    <div className="font-serif text-2xl font-bold text-[var(--foreground)] tracking-tight">
                        {formatMoney(totalGross)}
                    </div>
                    <div className="text-xs text-[var(--muted-foreground)] mt-2 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                        Across all clients & active matters
                    </div>
                </div>

                {/* Collected */}
                <div className="p-5 bg-[var(--card)] border border-emerald-200/60 rounded-xl shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between text-xs font-mono text-emerald-600 mb-2">
                        <span>COLLECTED REVENUE</span>
                        <span className="bg-emerald-100/70 text-emerald-700 px-2 py-0.5 rounded text-[11px] font-bold">
                            {collectionRate}%
                        </span>
                    </div>
                    <div className="font-serif text-2xl font-bold text-emerald-600 tracking-tight">
                        {formatMoney(totalCollected)}
                    </div>
                    <div className="text-xs text-[var(--muted-foreground)] mt-2 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                        {invoices.filter(i => getEffectiveStatus(i) === "paid").length} paid statements
                    </div>
                </div>

                {/* Pending */}
                <div className="p-5 bg-[var(--card)] border border-amber-200/60 rounded-xl shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between text-xs font-mono text-amber-600 mb-2">
                        <span>PENDING RECEIVABLES</span>
                        <span className="bg-amber-100/70 text-amber-700 px-2 py-0.5 rounded text-[11px] font-bold">
                            {invoices.filter(i => getEffectiveStatus(i) === "pending").length}
                        </span>
                    </div>
                    <div className="font-serif text-2xl font-bold text-amber-600 tracking-tight">
                        {formatMoney(totalPending)}
                    </div>
                    <div className="text-xs text-[var(--muted-foreground)] mt-2 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                        Awaiting client disbursement
                    </div>
                </div>

                {/* Overdue */}
                <div className="p-5 bg-[var(--card)] border border-rose-200/60 rounded-xl shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between text-xs font-mono text-rose-600 mb-2">
                        <span>OVERDUE BALANCE</span>
                        <span className="bg-rose-100/70 text-rose-700 px-2 py-0.5 rounded text-[11px] font-bold">
                            {invoices.filter(i => getEffectiveStatus(i) === "overdue").length}
                        </span>
                    </div>
                    <div className="font-serif text-2xl font-bold text-rose-600 tracking-tight">
                        {formatMoney(totalOverdue)}
                    </div>
                    <div className="text-xs text-[var(--muted-foreground)] mt-2 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                        Past contractual due date
                    </div>
                </div>
            </div>

            {/* Collection Efficiency Progress Bar */}
            <div className="p-4 sm:p-5 bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-mono font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                        Overall Collection Rate
                    </span>
                    <span className="text-xs font-mono font-bold text-[var(--foreground)]">
                        {collectionRate}% ({formatMoney(totalCollected)} of {formatMoney(totalGross)})
                    </span>
                </div>
                <div className="w-full h-2.5 bg-[var(--muted)] rounded-full overflow-hidden flex">
                    <div
                        className="h-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${collectionRate}%` }}
                        title={`Collected: ${collectionRate}%`}
                    />
                    <div
                        className="h-full bg-amber-400 transition-all duration-500"
                        style={{ width: `${totalGross > 0 ? (totalPending / totalGross) * 100 : 0}%` }}
                        title="Pending"
                    />
                    <div
                        className="h-full bg-rose-500 transition-all duration-500"
                        style={{ width: `${totalGross > 0 ? (totalOverdue / totalGross) * 100 : 0}%` }}
                        title="Overdue"
                    />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 mt-3 text-[11px] text-[var(--muted-foreground)] font-mono">
                    <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block shrink-0"></span> Paid ({formatMoney(totalCollected)})
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block shrink-0"></span> Pending ({formatMoney(totalPending)})
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block shrink-0"></span> Overdue ({formatMoney(totalOverdue)})
                    </span>
                </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 sm:gap-4 bg-[var(--card)] p-3.5 sm:p-4 rounded-xl border border-[var(--border)] shadow-sm">
                {/* Search Input */}
                <div className="relative flex-1 min-w-0">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--muted-foreground)] text-sm">
                        🔍
                    </span>
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by invoice #, client, matter, or description..."
                        className="w-full pl-10 pr-8 py-2 text-sm bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] transition-colors text-[var(--foreground)]"
                    />
                    {searchQuery && (
                        <button
                            onClick={() => setSearchQuery("")}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                        >
                            ✕
                        </button>
                    )}
                </div>

                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                    {/* Status Tabs */}
                    <div className="flex items-center overflow-x-auto bg-[var(--background)] border border-[var(--border)] rounded-lg p-1 text-xs font-mono">
                        {(["all", "pending", "partial", "paid", "overdue"] as const).map((s) => (
                            <button
                                key={s}
                                onClick={() => setStatusFilter(s)}
                                className={`px-2.5 sm:px-3 py-1.5 rounded capitalize whitespace-nowrap transition-all ${statusFilter === s
                                    ? "bg-[var(--primary)] text-white font-semibold shadow-xs"
                                    : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                                    }`}
                            >
                                {s}
                            </button>
                        ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:flex sm:items-center">
                        {/* Client Filter */}
                        <select
                            value={clientFilter}
                            onChange={(e) => setClientFilter(e.target.value)}
                            className="w-full sm:w-auto text-xs py-2 px-3 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                        >
                            <option value="all">All Clients</option>
                            {clients.map((c) => (
                                <option key={c._id || c.id} value={c._id || c.id}>
                                    {getClientName(c)}
                                </option>
                            ))}
                        </select>

                        {/* Sort Dropdown */}
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as any)}
                            className="w-full sm:w-auto text-xs py-2 px-3 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                        >
                            <option value="newest">Sort: Newest First</option>
                            <option value="oldest">Sort: Oldest First</option>
                            <option value="amount_desc">Amount: High to Low</option>
                            <option value="amount_asc">Amount: Low to High</option>
                            <option value="due_soon">Due Date: Soonest</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Invoices List Table */}
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-sm overflow-hidden">
                <div className="p-4 border-b border-[var(--border)] flex items-center justify-between bg-[var(--muted)]/20">
                    <div className="text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)]">
                        Showing {filteredInvoices.length} of {invoices.length} Invoices
                    </div>
                </div>

                {loading ? (
                    <div className="p-16 text-center text-[var(--muted-foreground)]">
                        <div className="animate-spin inline-block w-6 h-6 border-2 border-current border-t-transparent rounded-full mb-2"></div>
                        <p className="text-sm">Fetching legal fee records & payment ledgers...</p>
                    </div>
                ) : filteredInvoices.length === 0 ? (
                    <div className="p-16 text-center text-[var(--muted-foreground)]">
                        <div className="text-5xl mb-3 opacity-40">💳</div>
                        <h3 className="font-serif text-lg font-semibold text-[var(--foreground)] mb-1">
                            No invoices match your criteria
                        </h3>
                        <p className="text-xs max-w-sm mx-auto mb-5 text-[var(--muted-foreground)]">
                            {invoices.length === 0
                                ? "No fee statements have been generated in the system yet."
                                : "Try clearing your search query or adjusting your status filters."}
                        </p>
                        {invoices.length === 0 && (
                            <button
                                onClick={handleOpenCreate}
                                className="px-4 py-2 bg-[var(--primary)] text-white text-xs font-medium rounded-lg shadow-sm hover:brightness-110"
                            >
                                + Generate First Invoice
                            </button>
                        )}
                    </div>
                ) : (
                    <>
                        {/* Mobile & Tablet Responsive Invoice Cards (< lg) */}
                        <div className="lg:hidden divide-y divide-[var(--border)]">
                            {filteredInvoices.map((inv) => {
                                const effStatus = getEffectiveStatus(inv);
                                const paidAmt = getAmountPaid(inv);
                                const outstandingAmt = getOutstandingBalance(inv);
                                const clientObj = getClientObj(inv.clientId);
                                const clientName = getClientName(inv.clientId);
                                const matterObj = getMatterObj(inv.caseId);
                                const matterName = getMatterName(inv.caseId);
                                const isDueOverdue = effStatus === "overdue";

                                return (
                                    <div key={inv._id || inv.id} className="p-4 space-y-3 hover:bg-[var(--muted)]/20 transition-colors">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <button
                                                        onClick={() => setViewingInvoice(inv)}
                                                        className="font-mono text-xs font-bold text-[var(--primary)] hover:underline"
                                                    >
                                                        {inv.invoiceNumber}
                                                    </button>
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold capitalize ${effStatus === "paid"
                                                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                            : effStatus === "overdue"
                                                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                                                : effStatus === "partial"
                                                                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                                                                    : "bg-amber-50 text-amber-700 border border-amber-200"
                                                            }`}
                                                    >
                                                        {effStatus}
                                                    </span>
                                                </div>
                                                <div className="font-semibold text-sm text-[var(--foreground)] mt-1 truncate">
                                                    {clientObj?._id ? (
                                                        <Link to={`/internal/clients/${clientObj._id}`} className="hover:underline">
                                                            {clientName}
                                                        </Link>
                                                    ) : clientName}
                                                </div>
                                                {matterObj && (
                                                    <Link
                                                        to={`/internal/matters/${matterObj._id || matterObj.id}`}
                                                        className="text-xs text-[var(--muted-foreground)] hover:text-[var(--primary)] hover:underline block truncate mt-0.5"
                                                    >
                                                        ⚖️ {matterName}
                                                    </Link>
                                                )}
                                            </div>

                                            <div className="text-right shrink-0">
                                                <div className="font-mono text-sm font-bold text-[var(--foreground)]">
                                                    {formatMoney(Number(inv.amount))}
                                                </div>
                                                {paidAmt > 0 && outstandingAmt > 0 && (
                                                    <div className="text-[10px] font-mono mt-0.5">
                                                        <div className="text-emerald-600">Paid: {formatMoney(paidAmt)}</div>
                                                        <div className="text-amber-600 font-semibold">Bal: {formatMoney(outstandingAmt)}</div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className="text-xs text-[var(--muted-foreground)] line-clamp-2">
                                            {inv.description || "General Legal Retainer"}
                                        </div>

                                        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--muted-foreground)]">
                                            <span className={isDueOverdue ? "text-rose-600 font-bold" : ""}>
                                                Due: {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : "—"}{isDueOverdue ? " (Past Due)" : ""}
                                            </span>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border)]">
                                            <button
                                                onClick={() => setViewingInvoice(inv)}
                                                className="flex-1 min-w-[76px] px-2.5 py-1.5 text-xs bg-[var(--background)] border border-[var(--border)] rounded-md text-[var(--foreground)] hover:border-[var(--primary)] font-medium text-center"
                                            >
                                                📄 View
                                            </button>
                                            {outstandingAmt > 0 && (
                                                <button
                                                    onClick={() => handleOpenPartPayment(inv)}
                                                    className="flex-1 min-w-[92px] px-2.5 py-1.5 text-xs bg-blue-50 text-blue-700 border border-blue-300 rounded-md hover:bg-blue-100 font-medium text-center"
                                                >
                                                    💵 Part Pay
                                                </button>
                                            )}
                                            {effStatus !== "paid" && (
                                                <button
                                                    onClick={() => handleMarkPaid(inv)}
                                                    className="flex-1 min-w-[92px] px-2.5 py-1.5 text-xs bg-emerald-50 text-emerald-700 border border-emerald-300 rounded-md hover:bg-emerald-100 font-medium text-center"
                                                >
                                                    ✓ Mark Paid
                                                </button>
                                            )}
                                            <button
                                                onClick={() => handleOpenEdit(inv)}
                                                title="Edit Invoice"
                                                className="px-2.5 py-1.5 text-xs border border-[var(--border)] rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                                            >
                                                ✏️
                                            </button>
                                            <button
                                                onClick={() => setDeletingId(inv._id || inv.id || "")}
                                                title="Delete Invoice"
                                                className="px-2.5 py-1.5 text-xs border border-rose-200 rounded-md text-rose-500 hover:bg-rose-50"
                                            >
                                                🗑️
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Desktop Table View (>= lg) */}
                        <div className="hidden lg:block overflow-x-auto">
                            <table className="w-full text-left text-sm border-collapse">
                                <thead>
                                    <tr className="border-b border-[var(--border)] bg-[var(--muted)]/40 text-[11px] font-mono uppercase tracking-wider text-[var(--muted-foreground)]">
                                        <th className="py-3.5 px-4 font-semibold">Status</th>
                                        <th className="py-3.5 px-4 font-semibold">Invoice #</th>
                                        <th className="py-3.5 px-4 font-semibold">Client</th>
                                        <th className="py-3.5 px-4 font-semibold">Matter Reference</th>
                                        <th className="py-3.5 px-4 font-semibold">Description</th>
                                        <th className="py-3.5 px-4 font-semibold">Due Date</th>
                                        <th className="py-3.5 px-4 font-semibold text-right">Fee / Balance</th>
                                        <th className="py-3.5 px-4 font-semibold text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--border)]">
                                    {filteredInvoices.map((inv) => {
                                        const effStatus = getEffectiveStatus(inv);
                                        const paidAmt = getAmountPaid(inv);
                                        const outstandingAmt = getOutstandingBalance(inv);
                                        const clientObj = getClientObj(inv.clientId);
                                        const clientName = getClientName(inv.clientId);
                                        const matterObj = getMatterObj(inv.caseId);
                                        const matterName = getMatterName(inv.caseId);
                                        const isDueOverdue = effStatus === "overdue";

                                        return (
                                            <tr
                                                key={inv._id || inv.id}
                                                className="hover:bg-[var(--muted)]/30 transition-colors group"
                                            >
                                                {/* Status Badge */}
                                                <td className="py-3.5 px-4 whitespace-nowrap">
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono font-medium capitalize ${effStatus === "paid"
                                                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                            : effStatus === "overdue"
                                                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                                                : effStatus === "partial"
                                                                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                                                                    : "bg-amber-50 text-amber-700 border border-amber-200"
                                                            }`}
                                                    >
                                                        <span
                                                            className={`w-1.5 h-1.5 rounded-full ${effStatus === "paid"
                                                                ? "bg-emerald-500"
                                                                : effStatus === "overdue"
                                                                    ? "bg-rose-500"
                                                                    : effStatus === "partial"
                                                                        ? "bg-blue-500"
                                                                        : "bg-amber-500"
                                                                }`}
                                                        />
                                                        {effStatus}
                                                    </span>
                                                </td>

                                                {/* Invoice Number */}
                                                <td className="py-3.5 px-4 whitespace-nowrap">
                                                    <button
                                                        onClick={() => setViewingInvoice(inv)}
                                                        className="font-mono text-xs font-bold text-[var(--primary)] hover:underline flex items-center gap-1"
                                                    >
                                                        {inv.invoiceNumber}
                                                    </button>
                                                </td>

                                                {/* Client */}
                                                <td className="py-3.5 px-4">
                                                    <div className="font-medium text-[var(--foreground)] leading-tight">
                                                        {clientObj?._id ? (
                                                            <Link
                                                                to={`/internal/clients/${clientObj._id}`}
                                                                className="hover:underline hover:text-[var(--primary)]"
                                                            >
                                                                {clientName}
                                                            </Link>
                                                        ) : (
                                                            clientName
                                                        )}
                                                    </div>
                                                    {clientObj?.companyName && clientObj?.companyName !== clientName && (
                                                        <div className="text-[11px] text-[var(--muted-foreground)]">
                                                            {clientObj.companyName}
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Matter Reference */}
                                                <td className="py-3.5 px-4">
                                                    {matterObj ? (
                                                        <Link
                                                            to={`/internal/matters/${matterObj._id || matterObj.id}`}
                                                            className="font-serif text-xs text-[var(--foreground)] hover:text-[var(--primary)] hover:underline block max-w-xs truncate"
                                                            title={matterObj.title}
                                                        >
                                                            {matterName}
                                                        </Link>
                                                    ) : (
                                                        <span className="text-xs text-[var(--muted-foreground)]">—</span>
                                                    )}
                                                    {matterObj?.matterNumber && (
                                                        <span className="font-mono text-[10px] text-[var(--muted-foreground)] block">
                                                            {matterObj.matterNumber}
                                                        </span>
                                                    )}
                                                </td>

                                                {/* Description */}
                                                <td className="py-3.5 px-4 max-w-xs">
                                                    <span
                                                        className="text-xs text-[var(--foreground)] line-clamp-1"
                                                        title={inv.description}
                                                    >
                                                        {inv.description || "General Legal Retainer"}
                                                    </span>
                                                </td>

                                                {/* Due Date */}
                                                <td className="py-3.5 px-4 whitespace-nowrap">
                                                    <div
                                                        className={`text-xs font-mono ${isDueOverdue ? "text-rose-600 font-bold" : "text-[var(--muted-foreground)]"
                                                            }`}
                                                    >
                                                        {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : "—"}
                                                    </div>
                                                    {isDueOverdue && (
                                                        <div className="text-[10px] text-rose-500 font-semibold uppercase tracking-wider">
                                                            Past Due
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Amount & Outstanding Balance */}
                                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                    <div className="font-mono text-sm font-bold text-[var(--foreground)]">
                                                        {formatMoney(Number(inv.amount))}
                                                    </div>
                                                    {paidAmt > 0 && outstandingAmt > 0 && (
                                                        <div className="text-[11px] font-mono mt-0.5 space-y-0.5">
                                                            <div className="text-emerald-600">Paid: {formatMoney(paidAmt)}</div>
                                                            <div className="text-amber-600 font-semibold">Bal: {formatMoney(outstandingAmt)}</div>
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Actions */}
                                                <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button
                                                            onClick={() => setViewingInvoice(inv)}
                                                            title="View Statement & Receipt"
                                                            className="px-2 py-1 text-xs bg-[var(--background)] border border-[var(--border)] rounded text-[var(--foreground)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
                                                        >
                                                            📄 View
                                                        </button>

                                                        {outstandingAmt > 0 && (
                                                            <button
                                                                onClick={() => handleOpenPartPayment(inv)}
                                                                title="Deduct Client Part Payment from Outstanding Fee"
                                                                className="px-2 py-1 text-xs bg-blue-50 text-blue-700 border border-blue-300 rounded hover:bg-blue-100 transition-colors font-medium"
                                                            >
                                                                💵 Part Pay
                                                            </button>
                                                        )}

                                                        {effStatus !== "paid" && (
                                                            <button
                                                                onClick={() => handleMarkPaid(inv)}
                                                                title="Mark Full Remaining Balance as Paid"
                                                                className="px-2 py-1 text-xs bg-emerald-50 text-emerald-700 border border-emerald-300 rounded hover:bg-emerald-100 transition-colors font-medium"
                                                            >
                                                                ✓ Mark Paid
                                                            </button>
                                                        )}

                                                        <button
                                                            onClick={() => handleOpenEdit(inv)}
                                                            title="Edit Invoice"
                                                            className="p-1 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] rounded hover:bg-[var(--muted)] transition-colors"
                                                        >
                                                            ✏️
                                                        </button>

                                                        <button
                                                            onClick={() => setDeletingId(inv._id || inv.id || "")}
                                                            title="Delete Invoice"
                                                            className="p-1 text-xs text-rose-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors"
                                                        >
                                                            🗑️
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>

            {/* ── CREATE INVOICE MODAL ── */}
            {isCreateOpen && (
                <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-2xl max-w-lg w-full p-4 sm:p-6 my-4 sm:my-8 max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-4 mb-5">
                            <div>
                                <h3 className="font-serif text-lg sm:text-xl font-semibold text-[var(--foreground)]">
                                    Generate New Invoice
                                </h3>
                                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                                    Issue an official legal fee statement to a client matter.
                                </p>
                            </div>
                            <button
                                onClick={() => setIsCreateOpen(false)}
                                className="px-2.5 py-1 text-xs font-medium rounded-md border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] shrink-0"
                            >
                                ✕ Exit
                            </button>
                        </div>

                        <form onSubmit={handleCreateSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                        INVOICE NUMBER *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.invoiceNumber}
                                        onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                                        className="w-full text-xs font-mono px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                        AMOUNT ({currency}) *
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="1"
                                        required
                                        placeholder="0.00"
                                        value={formData.amount}
                                        onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                        className="w-full text-xs font-mono font-bold px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>
                            </div>

                            {/* Client & Matter */}
                            <div>
                                <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                    CLIENT *
                                </label>
                                <select
                                    required
                                    value={formData.clientId}
                                    onChange={(e) => {
                                        const cId = e.target.value;
                                        setFormData({
                                            ...formData,
                                            clientId: cId,
                                            // auto-select first matter of this client if available
                                            caseId: matters.find(m => m.clientId === cId)?._id || formData.caseId
                                        });
                                    }}
                                    className="w-full text-xs px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                >
                                    <option value="">Select a Client</option>
                                    {clients.map((c) => (
                                        <option key={c._id || c.id} value={c._id || c.id}>
                                            {getClientName(c)} {c.clientNumber ? `(${c.clientNumber})` : ""}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                    MATTER / CASE (OPTIONAL)
                                </label>
                                <select
                                    value={formData.caseId}
                                    onChange={(e) => setFormData({ ...formData, caseId: e.target.value })}
                                    className="w-full text-xs px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                >
                                    <option value="">No Matter Linked (General Retainer)</option>
                                    {matters
                                        .filter(m => !formData.clientId || m.clientId === formData.clientId)
                                        .map((m) => (
                                            <option key={m._id || m.id} value={m._id || m.id}>
                                                {m.title} {m.matterNumber ? `(${m.matterNumber})` : ""}
                                            </option>
                                        ))}
                                </select>
                            </div>

                            {/* Preset Descriptions */}
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)]">
                                        DESCRIPTION *
                                    </label>
                                    <span className="text-[10px] text-[var(--muted-foreground)] font-mono">
                                        Presets available
                                    </span>
                                </div>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Legal services rendered for courtroom representation"
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full text-xs px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)] mb-1.5"
                                />
                                <div className="flex flex-wrap gap-1 mt-1">
                                    {PRESET_DESCRIPTIONS.slice(0, 4).map((p) => (
                                        <button
                                            key={p}
                                            type="button"
                                            onClick={() => setFormData({ ...formData, description: p })}
                                            className="text-[10px] px-2 py-0.5 bg-[var(--muted)] text-[var(--muted-foreground)] rounded hover:text-[var(--foreground)] hover:bg-[var(--border)] transition-colors"
                                        >
                                            + {p.split("&")[0].trim()}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Dates */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                        ISSUE DATE
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={formData.issuedDate}
                                        onChange={(e) => setFormData({ ...formData, issuedDate: e.target.value })}
                                        className="w-full text-xs px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)] font-mono"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                        DUE DATE
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={formData.dueDate}
                                        onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                                        className="w-full text-xs px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)] font-mono"
                                    />
                                </div>
                            </div>

                            {/* Status */}
                            <div>
                                <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                    INITIAL STATUS
                                </label>
                                <select
                                    value={formData.status}
                                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                                    className="w-full text-xs px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                >
                                    <option value="pending">Pending (Unpaid)</option>
                                    <option value="paid">Paid (Payment Received)</option>
                                    <option value="overdue">Overdue</option>
                                </select>
                            </div>

                            {/* Submit */}
                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border)]">
                                <button
                                    type="button"
                                    onClick={() => setIsCreateOpen(false)}
                                    className="px-4 py-2 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-5 py-2 bg-[var(--primary)] text-white text-xs font-semibold rounded-lg shadow-sm hover:brightness-110 disabled:opacity-50 transition-all flex items-center gap-2"
                                >
                                    {submitting ? "Generating..." : "Create & Issue Invoice"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── EDIT INVOICE MODAL ── */}
            {editingInvoice && (
                <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-2xl max-w-lg w-full p-4 sm:p-6 my-4 sm:my-8 max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-4 mb-5">
                            <div>
                                <h3 className="font-serif text-lg sm:text-xl font-semibold text-[var(--foreground)]">
                                    Edit Invoice {editingInvoice.invoiceNumber}
                                </h3>
                                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                                    Update billing details, status, or due date.
                                </p>
                            </div>
                            <button
                                onClick={() => setEditingInvoice(null)}
                                className="px-2.5 py-1 text-xs font-medium rounded-md border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] shrink-0"
                            >
                                ✕ Exit
                            </button>
                        </div>

                        <form onSubmit={handleEditSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                        INVOICE NUMBER
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.invoiceNumber}
                                        onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                                        className="w-full text-xs font-mono px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                        AMOUNT ({currency})
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="1"
                                        required
                                        value={formData.amount}
                                        onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                        className="w-full text-xs font-mono font-bold px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                    CLIENT
                                </label>
                                <select
                                    value={formData.clientId}
                                    onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                                    className="w-full text-xs px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                >
                                    <option value="">Select a Client</option>
                                    {clients.map((c) => (
                                        <option key={c._id || c.id} value={c._id || c.id}>
                                            {getClientName(c)}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                    MATTER / CASE
                                </label>
                                <select
                                    value={formData.caseId}
                                    onChange={(e) => setFormData({ ...formData, caseId: e.target.value })}
                                    className="w-full text-xs px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                >
                                    <option value="">No Matter Linked</option>
                                    {matters.map((m) => (
                                        <option key={m._id || m.id} value={m._id || m.id}>
                                            {m.title}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                    DESCRIPTION
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full text-xs px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                        DUE DATE
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={formData.dueDate}
                                        onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                                        className="w-full text-xs font-mono px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                        STATUS
                                    </label>
                                    <select
                                        value={formData.status}
                                        onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                                        className="w-full text-xs px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    >
                                        <option value="pending">Pending</option>
                                        <option value="paid">Paid</option>
                                        <option value="overdue">Overdue</option>
                                    </select>
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border)]">
                                <button
                                    type="button"
                                    onClick={() => setEditingInvoice(null)}
                                    className="px-4 py-2 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-5 py-2 bg-[var(--primary)] text-white text-xs font-semibold rounded-lg shadow-sm hover:brightness-110 disabled:opacity-50 transition-all"
                                >
                                    {submitting ? "Saving..." : "Save Changes"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── RECORD PART PAYMENT & DEDUCT FROM OUTSTANDING FEE MODAL ── */}
            {partPayInvoice && (() => {
                const totalFee = Number(partPayInvoice.amount) || 0;
                const paidSoFar = getAmountPaid(partPayInvoice);
                const currentOutstanding = getOutstandingBalance(partPayInvoice);
                const enteredAmt = Math.max(0, parseFloat(partPayForm.amount) || 0);
                const projectedBalance = Math.max(0, Number((currentOutstanding - enteredAmt).toFixed(2)));
                const paymentHistory = Array.isArray(partPayInvoice.payments) ? partPayInvoice.payments : [];

                return (
                    <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-black/65 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
                        <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-2xl max-w-lg w-full p-4 sm:p-6 my-4 sm:my-8 max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-4 mb-5">
                                <div className="min-w-0">
                                    <h3 className="font-serif text-lg sm:text-xl font-semibold text-[var(--foreground)] flex items-center gap-2">
                                        <span>💵</span> Deduct Part Payment
                                    </h3>
                                    <p className="text-xs text-[var(--muted-foreground)] mt-0.5 truncate">
                                        {partPayInvoice.invoiceNumber} • {getClientName(partPayInvoice.clientId)}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setPartPayInvoice(null)}
                                    className="px-2.5 py-1 text-xs font-medium rounded-md border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] shrink-0"
                                >
                                    ✕ Exit
                                </button>
                            </div>

                            {/* Balance Summary Strip */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
                                <div className="p-3 rounded-lg bg-[var(--background)] border border-[var(--border)]">
                                    <div className="text-[10px] font-mono uppercase text-[var(--muted-foreground)]">Total Fee</div>
                                    <div className="font-mono text-sm font-bold text-[var(--foreground)] mt-0.5 break-all">{formatMoney(totalFee)}</div>
                                </div>
                                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25">
                                    <div className="text-[10px] font-mono uppercase text-emerald-600 dark:text-emerald-400">Paid So Far</div>
                                    <div className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 break-all">{formatMoney(paidSoFar)}</div>
                                </div>
                                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
                                    <div className="text-[10px] font-mono uppercase text-amber-600 dark:text-amber-400">Outstanding Fee</div>
                                    <div className="font-mono text-sm font-bold text-amber-600 dark:text-amber-400 mt-0.5 break-all">{formatMoney(currentOutstanding)}</div>
                                </div>
                            </div>

                            <form onSubmit={handlePartPaymentSubmit} className="space-y-4">
                                <div>
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-1.5">
                                        <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)]">
                                            PART PAYMENT AMOUNT TO DEDUCT ({currency}) *
                                        </label>
                                        <div className="flex items-center gap-1 flex-wrap">
                                            {[
                                                { label: "25%", val: Math.round(currentOutstanding * 0.25) },
                                                { label: "50%", val: Math.round(currentOutstanding * 0.5) },
                                                { label: "Full Balance", val: currentOutstanding },
                                            ].map(q => (
                                                <button
                                                    key={q.label}
                                                    type="button"
                                                    onClick={() => setPartPayForm({ ...partPayForm, amount: String(q.val) })}
                                                    className="text-[10px] px-2 py-0.5 rounded bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--border)] font-mono"
                                                >
                                                    {q.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="1"
                                        max={currentOutstanding}
                                        required
                                        autoFocus
                                        placeholder={`Up to ${currentOutstanding.toLocaleString()}`}
                                        value={partPayForm.amount}
                                        onChange={(e) => setPartPayForm({ ...partPayForm, amount: e.target.value })}
                                        className="w-full text-sm font-mono font-bold px-3 py-2.5 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                    />
                                </div>

                                {/* Live Deduction Preview */}
                                {enteredAmt > 0 && (
                                    <div className={`p-3 rounded-lg border text-xs font-mono space-y-1 ${enteredAmt > currentOutstanding ? "bg-rose-500/10 border-rose-500/30 text-rose-500" : "bg-blue-500/10 border-blue-500/30 text-[var(--foreground)]"}`}>
                                        <div className="flex justify-between">
                                            <span className="text-[var(--muted-foreground)]">Current Outstanding Fee:</span>
                                            <span>{formatMoney(currentOutstanding)}</span>
                                        </div>
                                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                                            <span>Less Part Payment:</span>
                                            <span>- {formatMoney(enteredAmt)}</span>
                                        </div>
                                        <div className="flex justify-between pt-1 border-t border-[var(--border)] font-bold">
                                            <span>Remaining Balance After Deduction:</span>
                                            <span>{enteredAmt > currentOutstanding ? "Exceeds Balance!" : formatMoney(projectedBalance)}</span>
                                        </div>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                            PAYMENT METHOD
                                        </label>
                                        <select
                                            value={partPayForm.method}
                                            onChange={(e) => setPartPayForm({ ...partPayForm, method: e.target.value })}
                                            className="w-full text-xs px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                        >
                                            <option value="Bank Transfer">Bank Transfer</option>
                                            <option value="Cash">Cash</option>
                                            <option value="Cheque">Cheque</option>
                                            <option value="POS / Card">POS / Card</option>
                                            <option value="Online Payment">Online Payment</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                            PAYMENT DATE
                                        </label>
                                        <input
                                            type="date"
                                            required
                                            value={partPayForm.paidAt}
                                            onChange={(e) => setPartPayForm({ ...partPayForm, paidAt: e.target.value })}
                                            className="w-full text-xs font-mono px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                            RECEIPT / TRANSFER REF
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="e.g. TRX-904821"
                                            value={partPayForm.reference}
                                            onChange={(e) => setPartPayForm({ ...partPayForm, reference: e.target.value })}
                                            className="w-full text-xs font-mono px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-mono font-medium text-[var(--muted-foreground)] mb-1">
                                            NOTE (OPTIONAL)
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="e.g. 1st installment deposit"
                                            value={partPayForm.note}
                                            onChange={(e) => setPartPayForm({ ...partPayForm, note: e.target.value })}
                                            className="w-full text-xs px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--foreground)]"
                                        />
                                    </div>
                                </div>

                                {paymentHistory.length > 0 && (
                                    <div className="rounded-lg border border-[var(--border)] overflow-hidden">
                                        <div className="bg-[var(--muted)]/50 px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[var(--muted-foreground)]">
                                            Previous Part Payments ({paymentHistory.length})
                                        </div>
                                        <div className="divide-y divide-[var(--border)] max-h-28 overflow-y-auto text-xs">
                                            {paymentHistory.map((p, idx) => (
                                                <div key={idx} className="px-3 py-1.5 flex items-center justify-between">
                                                    <div>
                                                        <span className="font-medium text-[var(--foreground)]">{p.method || "Payment"}</span>
                                                        {p.reference && <span className="text-[var(--muted-foreground)] font-mono ml-1.5">({p.reference})</span>}
                                                        <span className="text-[var(--muted-foreground)] ml-1.5">• {new Date(p.paidAt).toLocaleDateString()}</span>
                                                    </div>
                                                    <span className="font-mono font-bold text-emerald-600">{formatMoney(Number(p.amount))}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border)]">
                                    <button
                                        type="button"
                                        onClick={() => setPartPayInvoice(null)}
                                        className="px-4 py-2 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={submitting || enteredAmt <= 0 || enteredAmt > currentOutstanding + 0.005}
                                        className="px-5 py-2 bg-[var(--primary)] text-white text-xs font-semibold rounded-lg shadow-sm hover:brightness-110 disabled:opacity-50 transition-all"
                                    >
                                        {submitting ? "Deducting..." : "Deduct Part Payment"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                );
            })()}

            {/* ── VIEW / PRINT STATEMENT MODAL ── */}
            {viewingInvoice && (
                <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/70 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
                    <div className="bg-white text-slate-900 rounded-xl sm:rounded-2xl shadow-2xl max-w-2xl w-full p-4 sm:p-6 md:p-8 my-2 sm:my-6 max-h-[94vh] overflow-y-auto relative">
                        {/* Action buttons (sticky & hidden on print) */}
                        <div className="sticky top-0 z-10 -mx-4 sm:-mx-6 md:-mx-8 px-4 sm:px-6 md:px-8 pt-1 pb-4 mb-5 bg-white/95 backdrop-blur-xs border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 print:hidden">
                            <span className="text-xs font-mono text-slate-500 uppercase tracking-widest font-semibold">
                                Legal Statement of Fee
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                <button
                                    onClick={() => window.print()}
                                    className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 transition-colors flex items-center gap-1.5 shadow-sm"
                                >
                                    🖨️ Print / PDF
                                </button>
                                {getOutstandingBalance(viewingInvoice) > 0 && (
                                    <button
                                        onClick={() => handleOpenPartPayment(viewingInvoice)}
                                        className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 transition-colors shadow-sm"
                                    >
                                        💵 Part Pay
                                    </button>
                                )}
                                {getEffectiveStatus(viewingInvoice) !== "paid" && (
                                    <button
                                        onClick={() => handleMarkPaid(viewingInvoice)}
                                        className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-700 transition-colors shadow-sm"
                                    >
                                        ✓ Mark Paid
                                    </button>
                                )}
                                <button
                                    onClick={() => setViewingInvoice(null)}
                                    className="px-3 py-1.5 bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1"
                                >
                                    ✕ Exit Invoice
                                </button>
                            </div>
                        </div>

                        {/* Statement Body (Printable) */}
                        <div className="space-y-5 sm:space-y-6">
                            {/* Firm Letterhead Header */}
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                <div className="flex items-start sm:items-center gap-3 min-w-0">
                                    <img src={logo} alt="Stalwart Law Consult" className="h-9 sm:h-10 w-auto object-contain shrink-0" />
                                    <div className="min-w-0">
                                        <h2 className="font-serif text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                                            STALWART LAW CONSULT
                                        </h2>
                                        <p className="text-[10px] sm:text-[11px] text-slate-500 tracking-wide uppercase">
                                            Barristers, Solicitors &amp; Legal Practitioners
                                        </p>
                                        <p className="text-[10px] sm:text-[11px] text-slate-400 break-words">
                                            29 Bende Street, Old Port Harcourt Township, Port Harcourt, Rivers State, Nigeria · info@stalwartlaw.com
                                        </p>
                                    </div>
                                </div>

                                <div className="sm:text-right shrink-0 flex sm:block items-center justify-between border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                                    <div>
                                        <div className="font-serif text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                                            FEE NOTE
                                        </div>
                                        <div className="font-mono text-xs font-bold text-slate-600">
                                            {viewingInvoice.invoiceNumber}
                                        </div>
                                    </div>
                                    <div className="sm:mt-1">
                                        <span
                                            className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-mono font-bold uppercase tracking-wider ${getEffectiveStatus(viewingInvoice) === "paid"
                                                ? "bg-emerald-100 text-emerald-800"
                                                : getEffectiveStatus(viewingInvoice) === "overdue"
                                                    ? "bg-rose-100 text-rose-800"
                                                    : getEffectiveStatus(viewingInvoice) === "partial"
                                                        ? "bg-blue-100 text-blue-800"
                                                        : "bg-amber-100 text-amber-800"
                                                }`}
                                        >
                                            {getEffectiveStatus(viewingInvoice)}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Client & Metadata Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 p-3.5 sm:p-4 bg-slate-50 rounded-xl border border-slate-200/80 text-xs">
                                <div className="min-w-0">
                                    <div className="font-mono text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-1">
                                        BILLED TO:
                                    </div>
                                    <div className="font-bold text-slate-900 text-sm break-words">
                                        {getClientName(viewingInvoice.clientId)}
                                    </div>
                                    {getClientObj(viewingInvoice.clientId)?.companyName && (
                                        <div className="text-slate-600 break-words">
                                            {getClientObj(viewingInvoice.clientId)?.companyName}
                                        </div>
                                    )}
                                    {getClientObj(viewingInvoice.clientId)?.email && (
                                        <div className="text-slate-500 font-mono mt-0.5 break-all">
                                            {getClientObj(viewingInvoice.clientId)?.email}
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-1.5 sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-200/70">
                                    <div>
                                        <span className="text-slate-400 font-mono text-[10px] uppercase mr-2">Issue Date:</span>
                                        <span className="font-mono font-medium text-slate-800">
                                            {viewingInvoice.issuedDate ? new Date(viewingInvoice.issuedDate).toLocaleDateString() : "—"}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 font-mono text-[10px] uppercase mr-2">Due Date:</span>
                                        <span className="font-mono font-medium text-slate-800">
                                            {viewingInvoice.dueDate ? new Date(viewingInvoice.dueDate).toLocaleDateString() : "—"}
                                        </span>
                                    </div>
                                    {viewingInvoice.caseId && (
                                        <div>
                                            <span className="text-slate-400 font-mono text-[10px] uppercase mr-2">Matter Ref:</span>
                                            <span className="font-serif font-semibold text-slate-800 break-words">
                                                {getMatterName(viewingInvoice.caseId)}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Line Item Table */}
                            <div className="border border-slate-200 rounded-xl overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="bg-slate-100/80 border-b border-slate-200 font-mono text-slate-500 uppercase tracking-wider">
                                            <th className="py-2.5 px-3 sm:px-4">Item Description</th>
                                            <th className="py-2.5 px-3 sm:px-4 text-right whitespace-nowrap">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        <tr>
                                            <td className="py-3.5 sm:py-4 px-3 sm:px-4">
                                                <div className="font-semibold text-slate-900 text-xs sm:text-sm mb-0.5">
                                                    {viewingInvoice.description || "Professional Legal Services Rendered"}
                                                </div>
                                                <div className="text-slate-500 text-[11px]">
                                                    Legal representation, consultation, and litigation disbursements as agreed under counsel mandate.
                                                </div>
                                            </td>
                                            <td className="py-3.5 sm:py-4 px-3 sm:px-4 text-right font-mono font-bold text-xs sm:text-sm text-slate-900 whitespace-nowrap">
                                                {formatMoney(Number(viewingInvoice.amount))}
                                            </td>
                                        </tr>
                                    </tbody>
                                    <tfoot>
                                        <tr className="bg-slate-50 border-t border-slate-200 font-mono">
                                            <td className="py-2.5 px-3 sm:px-4 text-right text-slate-600 text-[11px] sm:text-xs">GROSS FEE ({currency}):</td>
                                            <td className="py-2.5 px-3 sm:px-4 text-right text-xs sm:text-sm text-slate-800 font-semibold whitespace-nowrap">
                                                {formatMoney(Number(viewingInvoice.amount))}
                                            </td>
                                        </tr>
                                        {getAmountPaid(viewingInvoice) > 0 && (
                                            <tr className="bg-emerald-50/70 border-t border-slate-200 font-mono">
                                                <td className="py-2.5 px-3 sm:px-4 text-right text-emerald-700 text-[11px] sm:text-xs">LESS: PART PAYMENTS:</td>
                                                <td className="py-2.5 px-3 sm:px-4 text-right text-xs sm:text-sm text-emerald-700 font-bold whitespace-nowrap">
                                                    - {formatMoney(getAmountPaid(viewingInvoice))}
                                                </td>
                                            </tr>
                                        )}
                                        <tr className="bg-slate-100 border-t border-slate-300 font-mono font-bold">
                                            <td className="py-3 px-3 sm:px-4 text-right text-slate-800 text-[11px] sm:text-xs">OUTSTANDING BALANCE ({currency}):</td>
                                            <td className="py-3 px-3 sm:px-4 text-right text-sm sm:text-base text-slate-900 font-serif font-bold whitespace-nowrap">
                                                {formatMoney(getOutstandingBalance(viewingInvoice))}
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            {/* Itemized Part Payment Deductions */}
                            {Array.isArray(viewingInvoice.payments) && viewingInvoice.payments.length > 0 && (
                                <div className="border border-emerald-200 bg-emerald-50/40 rounded-xl overflow-hidden text-xs">
                                    <div className="px-3.5 sm:px-4 py-2 bg-emerald-100/60 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                                        Part Payment &amp; Deduction History ({viewingInvoice.payments.length})
                                    </div>
                                    <div className="divide-y divide-emerald-100">
                                        {viewingInvoice.payments.map((p, idx) => (
                                            <div key={idx} className="px-3.5 sm:px-4 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 text-slate-700">
                                                <div className="min-w-0">
                                                    <span className="font-semibold text-slate-900">{p.method || "Payment"}</span>
                                                    {p.reference && <span className="font-mono text-slate-500 ml-1.5">Ref: {p.reference}</span>}
                                                    {p.note && <span className="text-slate-500 ml-1.5">— {p.note}</span>}
                                                    <div className="text-[10px] text-slate-400">
                                                        {new Date(p.paidAt).toLocaleDateString()} • Recorded by {p.recordedBy || "Administration"}
                                                    </div>
                                                </div>
                                                <span className="font-mono font-bold text-emerald-700 shrink-0">
                                                    - {formatMoney(Number(p.amount))}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Payment Instructions */}
                            <div className="p-3.5 sm:p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5">
                                <div className="font-mono text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                                    REMITTANCE &amp; WIRE INSTRUCTIONS
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4 text-slate-700 font-mono text-[11px] pt-1">
                                    <div>
                                        <span className="text-slate-400">Bank Name:</span> Zenith Bank
                                    </div>
                                    <div>
                                        <span className="text-slate-400">Account Name:</span> Stalwart Law Consult
                                    </div>
                                    <div>
                                        <span className="text-slate-400">Account No:</span> 1015382473
                                    </div>
                                    <div>
                                        <span className="text-slate-400">Sort / SWIFT:</span> ZEIBNGLA
                                    </div>
                                </div>
                            </div>

                            {/* Signature Footer */}
                            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-4 border-t border-slate-200 text-xs text-slate-500">
                                <div>
                                    <p className="italic">Thank you for retaining Stalwart Law Consult.</p>
                                    <p className="text-[10px] text-slate-400">Issued By: Stalwart Law Consult · accounts@stalwartlaw.com</p>
                                </div>
                                <div className="sm:text-right">
                                    <div className="font-serif italic font-bold text-slate-800 text-sm mb-1">
                                        Stalwart Law Consult
                                    </div>
                                    <div className="text-[10px] font-mono text-slate-400">Accounts &amp; Finance</div>
                                </div>
                            </div>

                            {/* Bottom Exit Invoice Bar (hidden on print) */}
                            <div className="flex justify-end pt-4 border-t border-slate-200 print:hidden">
                                <button
                                    type="button"
                                    onClick={() => setViewingInvoice(null)}
                                    className="w-full sm:w-auto px-5 py-2.5 sm:py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-colors"
                                >
                                    ← Exit Invoice Statement
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── DELETE CONFIRMATION MODAL ── */}
            {deletingId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xl max-w-sm w-full p-6 text-center animate-in fade-in zoom-in-95 duration-150">
                        <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center text-xl mx-auto mb-4">
                            ⚠️
                        </div>
                        <h3 className="font-serif text-lg font-semibold text-[var(--foreground)] mb-1">
                            Void & Delete Invoice?
                        </h3>
                        <p className="text-xs text-[var(--muted-foreground)] mb-5">
                            Are you sure you want to permanently remove this fee statement from the billing registry? This action cannot be reversed.
                        </p>
                        <div className="flex items-center justify-center gap-3">
                            <button
                                onClick={() => setDeletingId(null)}
                                className="px-4 py-2 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => handleDelete(deletingId)}
                                className="px-4 py-2 bg-rose-600 text-white text-xs font-semibold rounded-lg hover:bg-rose-700 transition-colors shadow-sm"
                            >
                                Yes, Void Invoice
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
