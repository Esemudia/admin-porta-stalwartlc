import { getSession } from './auth';

// In production on Vercel, default to the live backend URL unless overridden by VITE_API_URL.
// In local dev, default to empty string so requests hit the local Vite dev proxy.
const BACKEND_BASE = import.meta.env.VITE_API_URL !== undefined 
    ? import.meta.env.VITE_API_URL 
    : (import.meta.env.PROD ? 'https://api.stalwartlc.com' : '');

export const API_BASE = `${BACKEND_BASE}/api/v1`;

export function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
    const session = getSession();
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(extra || {})
    };
    if (session?.token) {
        headers['Authorization'] = `Bearer ${session.token}`;
    }
    if (session?.role) {
        headers['x-user-role'] = session.role;
    }
    if (session?.name) {
        headers['x-user-name'] = session.name;
    }
    if (session?.email) {
        headers['x-user-email'] = session.email;
    }
    if (session?.userId) {
        headers['x-user-id'] = session.userId;
    }
    return headers;
}

export async function fetchClients() {
    const res = await fetch(`${API_BASE}/clients`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch clients');
    return res.json();
}

export async function fetchMatters() {
    const res = await fetch(`${API_BASE}/matters`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch matters');
    return res.json();
}

export async function fetchDocuments() {
    const res = await fetch(`${API_BASE}/documents`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch documents');
    return res.json();
}

export async function fetchUsers() {
    const res = await fetch(`${API_BASE}/users`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch users');
    return res.json();
}

export async function createClient(data: any) {
    const res = await fetch(`${API_BASE}/clients`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    return res.json();
}

export async function createMatter(data: any) {
    const res = await fetch(`${API_BASE}/matters`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to create matter');
    }
    return res.json();
}

export async function createDocument(data: any) {
    const res = await fetch(`${API_BASE}/documents`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to create document');
    }
    return res.json();
}

export async function createUser(data: any) {
    const res = await fetch(`${API_BASE}/users`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to create user');
    }
    return res.json();
}
export async function updateClient(id: string, data: any) {
    const res = await fetch(`${API_BASE}/clients/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    return res.json();
}

export async function updateMatter(id: string, data: any) {
    const res = await fetch(`${API_BASE}/matters/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update matter');
    }
    return res.json();
}

export async function reassignMatterClient(
    matterId: string,
    payload: { clientId: string; transferLinkedRecords?: boolean; reason?: string },
) {
    const session = getSession();
    const res = await fetch(`${API_BASE}/matters/${matterId}/reassign-client`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
            ...payload,
            userRole: session?.role,
        }),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to move matter to the selected client');
    }
    return res.json();
}

export async function deleteMatter(id: string, reason?: string) {
    const session = getSession();
    const res = await fetch(`${API_BASE}/matters/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
            reason,
            userRole: session?.role,
        }),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to delete case');
    }
    return res.json();
}

export async function updateDocument(id: string, data: any) {
    const res = await fetch(`${API_BASE}/documents/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update document');
    }
    return res.json();
}

export async function updateDocumentCategory(id: string, category: string, reason?: string) {
    const session = getSession();
    const res = await fetch(`${API_BASE}/documents/${id}/category`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
            category,
            reason,
            userRole: session?.role,
        })
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update document category');
    }
    return res.json();
}

export async function bulkUpdateDocumentCategory(documentIds: string[], category: string, reason?: string) {
    const session = getSession();
    const res = await fetch(`${API_BASE}/documents/bulk-category`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
            documentIds,
            category,
            reason,
            userRole: session?.role,
        }),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to move documents to the selected category');
    }
    return res.json();
}

export async function updateUser(id: string, data: any) {
    const res = await fetch(`${API_BASE}/users/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    return res.json();
}

export async function getClient(id: string) {
    const res = await fetch(`${API_BASE}/clients/${id}`, { headers: getAuthHeaders() });
    return res.json();
}

export async function getMatter(id: string) {
    const res = await fetch(`${API_BASE}/matters/${id}`, { headers: getAuthHeaders() });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to retrieve matter');
    }
    return res.json();
}

export async function getDocument(id: string) {
    const res = await fetch(`${API_BASE}/documents/${id}`, { headers: getAuthHeaders() });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to retrieve document');
    }
    return res.json();
}

export async function getUser(id: string) {
    const res = await fetch(`${API_BASE}/users/${id}`, { headers: getAuthHeaders() });
    return res.json();
}

export async function archiveClient(id: string) {
    const res = await fetch(`${API_BASE}/clients/${id}/archive`, { method: 'POST', headers: getAuthHeaders() });
    return res.json();
}

export async function deleteClient(id: string) {
    const res = await fetch(`${API_BASE}/clients/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.message || 'Failed to delete client');
    }
    return data;
}

export async function closeMatter(id: string) {
    const res = await fetch(`${API_BASE}/matters/${id}/close`, { method: 'POST', headers: getAuthHeaders() });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to close matter');
    }
    return res.json();
}

export async function assignLawyersToMatter(id: string, lawyerIds: string[]) {
    const res = await fetch(`${API_BASE}/matters/${id}/assign`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ lawyerIds })
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to assign lawyer');
    }
    return res.json();
}

export async function deleteDocument(id: string) {
    const res = await fetch(`${API_BASE}/documents/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to delete document');
    }
    return res.json();
}

export async function deleteUser(id: string) {
    const res = await fetch(`${API_BASE}/users/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
    return res.json();
}

export async function uploadDocument(data: any, file: File) {
    if (file && file.size > 20 * 1024 * 1024) {
        throw new Error('File size exceeds the 20MB limit.');
    }
    const session = getSession();
    const formData = new FormData();
    formData.append('file', file);
    Object.keys(data).forEach(k => {
        if (data[k] !== undefined && data[k] !== null) {
            formData.append(k, data[k]);
        }
    });

    const headers: Record<string, string> = {};
    if (session?.token) headers['Authorization'] = `Bearer ${session.token}`;
    if (session?.role) headers['x-user-role'] = session.role;
    if (session?.name) headers['x-user-name'] = session.name;
    if (session?.email) headers['x-user-email'] = session.email;
    if (session?.userId) headers['x-user-id'] = session.userId;

    const res = await fetch(`${API_BASE}/documents/upload`, {
        method: 'POST',
        headers,
        body: formData
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to upload document');
    }
    return res.json();
}

export type DocumentAlterationActionType = 'edit' | 'delete' | 'replace_file' | 'other';

export interface DocumentAlterationRequestItem {
    _id: string;
    documentId: string;
    documentName?: string;
    documentNumber?: string;
    matterId?: string;
    actionType: DocumentAlterationActionType;
    status: 'pending' | 'approved' | 'rejected' | 'cancelled';
    proposedChanges?: Record<string, any>;
    previousValues?: Record<string, any>;
    reason: string;
    requestedById?: string;
    requestedByName: string;
    requestedByEmail?: string;
    requestedByRole: string;
    reviewedByName?: string;
    reviewedByRole?: string;
    reviewedAt?: string;
    reviewNote?: string;
    createdAt?: string;
    updatedAt?: string;
}

export async function fetchDocumentAlterationRequests(status?: string, documentId?: string): Promise<DocumentAlterationRequestItem[]> {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (documentId) params.set('documentId', documentId);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${API_BASE}/documents/alteration-requests${qs}`, {
        headers: getAuthHeaders()
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to load document alteration requests');
    }
    return res.json();
}

export async function fetchPendingDocumentAlterationCount(): Promise<{ count: number }> {
    const res = await fetch(`${API_BASE}/documents/alteration-requests/pending-count`, {
        headers: getAuthHeaders()
    });
    if (!res.ok) return { count: 0 };
    return res.json();
}

export async function requestDocumentAlteration(
    documentId: string,
    payload: {
        actionType: DocumentAlterationActionType;
        reason: string;
        proposedChanges?: Record<string, any>;
        alterationDetails?: string;
    },
    file?: File | null
) {
    const session = getSession();

    if (file) {
        if (file.size > 20 * 1024 * 1024) {
            throw new Error('Replacement file size exceeds the 20MB limit.');
        }
        const formData = new FormData();
        formData.append('file', file);
        formData.append('actionType', payload.actionType);
        formData.append('reason', payload.reason);
        if (payload.proposedChanges && Object.keys(payload.proposedChanges).length > 0) {
            formData.append('proposedChanges', JSON.stringify(payload.proposedChanges));
        }
        if (payload.alterationDetails) {
            formData.append('alterationDetails', payload.alterationDetails);
        }
        if (session?.name) formData.append('requestedByName', session.name);
        if (session?.role) formData.append('requestedByRole', session.role);
        if (session?.email) formData.append('requestedByEmail', session.email);

        const headers: Record<string, string> = {};
        if (session?.token) headers['Authorization'] = `Bearer ${session.token}`;
        if (session?.role) headers['x-user-role'] = session.role;
        if (session?.name) headers['x-user-name'] = session.name;
        if (session?.email) headers['x-user-email'] = session.email;
        if (session?.userId) headers['x-user-id'] = session.userId;

        const res = await fetch(`${API_BASE}/documents/${documentId}/alteration-requests`, {
            method: 'POST',
            headers,
            body: formData
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.message || 'Failed to submit document alteration request');
        }
        return res.json();
    }

    const res = await fetch(`${API_BASE}/documents/${documentId}/alteration-requests`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
            ...payload,
            requestedByName: session?.name || 'Staff Member',
            requestedByRole: session?.role || 'lawyer',
            requestedByEmail: session?.email || ''
        })
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to submit document alteration request');
    }
    return res.json();
}

export async function approveDocumentAlteration(requestId: string, reviewNote?: string) {
    const session = getSession();
    const res = await fetch(`${API_BASE}/documents/alteration-requests/${requestId}/approve`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
            role: session?.role,
            reviewedByName: session?.name || 'Administrator',
            reviewNote
        })
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to approve alteration request');
    }
    return res.json();
}

export async function rejectDocumentAlteration(requestId: string, reason?: string) {
    const session = getSession();
    const res = await fetch(`${API_BASE}/documents/alteration-requests/${requestId}/reject`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
            role: session?.role,
            reviewedByName: session?.name || 'Administrator',
            reason
        })
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to reject alteration request');
    }
    return res.json();
}

export async function cancelDocumentAlteration(requestId: string) {
    const res = await fetch(`${API_BASE}/documents/alteration-requests/${requestId}/cancel`, {
        method: 'PATCH',
        headers: getAuthHeaders()
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to cancel alteration request');
    }
    return res.json();
}


export async function fetchTasks() {
    const res = await fetch(`${API_BASE}/tasks`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch tasks');
    return res.json();
}

export async function fetchTaskNotifications(): Promise<{ notifications: any[]; unreadCount: number }> {
    const res = await fetch(`${API_BASE}/tasks/notifications`, { headers: getAuthHeaders() });
    if (!res.ok) return { notifications: [], unreadCount: 0 };
    return res.json();
}

export async function markTaskNotificationRead(notifId: string) {
    const res = await fetch(`${API_BASE}/tasks/notifications/${notifId}/read`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
    });
    if (!res.ok) return null;
    return res.json();
}

export async function markAllTaskNotificationsRead() {
    const res = await fetch(`${API_BASE}/tasks/notifications/read-all`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
    });
    if (!res.ok) return { modifiedCount: 0 };
    return res.json();
}

export async function createTask(data: any) {
    const session = getSession();
    const payload = {
        ...data,
        creatorRole: data.creatorRole || session?.role || 'super_admin',
        creatorName: data.creatorName || session?.name || 'Staff'
    };
    const res = await fetch(`${API_BASE}/tasks`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
    });
    return res.json();
}

export async function updateTask(id: string, data: any) {
    const res = await fetch(`${API_BASE}/tasks/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    return res.json();
}

export async function approveTask(id: string, note?: string) {
    const session = getSession();
    const res = await fetch(`${API_BASE}/tasks/${id}/approve`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
            role: session?.role,
            approvedBy: session?.name || 'Administrator',
            note
        })
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to approve task');
    }
    return res.json();
}

export async function rejectTask(id: string, reason?: string) {
    const session = getSession();
    const res = await fetch(`${API_BASE}/tasks/${id}/reject`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
            role: session?.role,
            reason: reason || 'Rejected by administration review'
        })
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to reject task');
    }
    return res.json();
}

export async function deleteTask(id: string) {
    const res = await fetch(`${API_BASE}/tasks/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
    });
    return res.json();
}
export async function fetchEvents() { const res = await fetch(`${API_BASE}/events`); if (!res.ok) throw new Error(); return res.json(); }
export async function createEvent(data: any) { const res = await fetch(`${API_BASE}/events`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); return res.json(); }
export async function updateEvent(id: string, data: any) { const res = await fetch(`${API_BASE}/events/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); return res.json(); }
export async function deleteEvent(id: string) { const res = await fetch(`${API_BASE}/events/${id}`, { method: 'DELETE' }); return res.json(); }
export async function fetchInvoices() {
    const res = await fetch(`${API_BASE}/invoices`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch invoices');
    return res.json();
}
export async function getInvoice(id: string) {
    const res = await fetch(`${API_BASE}/invoices/${id}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch invoice');
    return res.json();
}
export async function createInvoice(data: any) {
    const res = await fetch(`${API_BASE}/invoices`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to create invoice');
    }
    return res.json();
}
export async function updateInvoice(id: string, data: any) {
    const res = await fetch(`${API_BASE}/invoices/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update invoice');
    }
    return res.json();
}
export async function deleteInvoice(id: string) {
    const res = await fetch(`${API_BASE}/invoices/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to delete invoice');
    }
    return res.json();
}
export async function payInvoice(id: string) {
    const res = await fetch(`${API_BASE}/invoices/${id}/pay`, {
        method: 'POST',
        headers: getAuthHeaders()
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to process payment');
    }
    return res.json();
}
export async function recordInvoicePartPayment(
    id: string,
    data: {
        amount: number;
        method?: string;
        reference?: string;
        note?: string;
        paidAt?: string;
    }
) {
    const session = getSession();
    const res = await fetch(`${API_BASE}/invoices/${id}/part-payment`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
            ...data,
            recordedBy: session?.name || 'Administration'
        })
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to record part payment');
    }
    return res.json();
}
export async function fetchCommunications(params?: any) {
    const cleanParams: Record<string, string> = {};
    if (params) {
        Object.entries(params).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '') {
                cleanParams[k] = String(v);
            }
        });
    }
    const queryStr = Object.keys(cleanParams).length > 0 ? '?' + new URLSearchParams(cleanParams).toString() : '';
    const res = await fetch(`${API_BASE}/communications${queryStr}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch communications');
    return res.json();
}

export async function fetchClientInstructions(params?: { matterId?: string; clientId?: string; requestStatus?: string }) {
    const cleanParams: Record<string, string> = {};
    if (params) {
        Object.entries(params).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '') {
                cleanParams[k] = String(v);
            }
        });
    }
    const queryStr = Object.keys(cleanParams).length > 0 ? '?' + new URLSearchParams(cleanParams).toString() : '';
    const res = await fetch(`${API_BASE}/communications/client-instructions${queryStr}`, { headers: getAuthHeaders() });
    if (!res.ok) return [];
    return res.json();
}

export async function updateClientInstructionStatus(
    id: string,
    payload: { requestStatus: 'pending' | 'acknowledged' | 'in_progress' | 'completed'; adminResponse?: string },
) {
    const session = getSession();
    const res = await fetch(`${API_BASE}/communications/client-instructions/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
            ...payload,
            respondedBy: session?.name || 'Counsel / Administration',
        }),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update client instruction');
    }
    return res.json();
}

export interface ClientUpdatePayload {
    clientId?: string;
    clientIds?: string[] | 'all';
    sendToAll?: boolean;
    matterId?: string;
    matterTitle?: string;
    subject: string;
    body: string;
    nextStep?: string;
    followUpDate?: string;
    followUpTime?: string;
    followUpLocation?: string;
    scheduleCalendarFollowUp?: boolean;
    sendMessage?: boolean;
    sendEmail?: boolean;
    includeRepresentative?: boolean;
    cc?: string[];
}

export interface ClientUpdateResponse {
    message: string;
    totalClients: number;
    messagesSaved: number;
    emailsSent: number;
    emailsFailed: number;
    calendarEventsCreated?: number;
    smtpConfigured: boolean;
    emailProvider: string;
    emailConfigHint?: string;
    results: Array<{
        clientId: string;
        clientName: string;
        email: string;
        cc: string[];
        messageId?: string;
        messageSaved: boolean;
        followUpEventId?: string;
        emailStatus: 'sent' | 'failed' | 'not_configured' | 'skipped';
        emailError?: string;
    }>;
}

export async function fetchEmailTransportStatus() {
    const res = await fetch(`${API_BASE}/communications/email-status`, { headers: getAuthHeaders() });
    if (!res.ok) return { configured: false, provider: 'none' };
    return res.json();
}

export async function sendClientUpdate(payload: ClientUpdatePayload): Promise<ClientUpdateResponse> {
    const session = getSession();
    const res = await fetch(`${API_BASE}/communications/client-update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
            ...payload,
            senderName: session?.name || 'Administration (Stalwart Law Consult)',
            senderRole: session?.role,
            from: session?.email || undefined,
        })
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to send client update');
    }
    return res.json();
}
export async function sendEmailCommunication(data: any) {
    const res = await fetch(`${API_BASE}/communications/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to dispatch outbound email');
    }
    return res.json();
}
export async function receiveEmailCommunication(data: any) {
    const res = await fetch(`${API_BASE}/communications/receive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to process inbound email');
    }
    return res.json();
}
export async function fetchServerConfig() {
    const res = await fetch(`${API_BASE}/communications/server-config`);
    if (!res.ok) throw new Error('Failed to fetch server config');
    return res.json();
}
export async function verifyDomainMx(domain: string) {
    const res = await fetch(`${API_BASE}/communications/verify-mx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ domain })
    });
    if (!res.ok) throw new Error('Failed to verify MX records');
    return res.json();
}
export async function toggleStarCommunication(id: string) {
    const res = await fetch(`${API_BASE}/communications/${id}/star`, {
        method: 'PATCH',
        headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to update star status');
    return res.json();
}
export async function markCommunicationAsRead(id: string) {
    const res = await fetch(`${API_BASE}/communications/${id}/read`, {
        method: 'PATCH',
        headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to mark message as read');
    return res.json();
}
export async function deleteCommunication(id: string) {
    const res = await fetch(`${API_BASE}/communications/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to delete message');
    return res.json();
}
export async function fetchChatChannels() {
    const res = await fetch(`${API_BASE}/communications/chat/channels`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch chat channels');
    return res.json();
}
export async function fetchChatMessages(roomId: string = 'chambers-general') {
    const res = await fetch(`${API_BASE}/communications/chat/messages?roomId=${encodeURIComponent(roomId)}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch chat messages');
    return res.json();
}
export async function sendChatMessage(data: any) {
    const res = await fetch(`${API_BASE}/communications/chat/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to dispatch chat message');
    }
    return res.json();
}
export async function fetchVerificationRecords() { const res = await fetch(`${API_BASE}/verification`); if (!res.ok) throw new Error(); return res.json(); }
export async function createVerificationRecord(data: any) {
    const res = await fetch(`${API_BASE}/verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to issue verification record');
    }
    return res.json();
}
export async function lookupVerificationRecord(query: string) {
    const res = await fetch(`${API_BASE}/verification/lookup/${encodeURIComponent(query)}`);
    if (!res.ok) return null;
    return res.json();
}
export async function revokeVerificationRecord(id: string, reason: string) {
    const res = await fetch(`${API_BASE}/verification/${id}/revoke`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ reason })
    });
    if (!res.ok) throw new Error('Failed to revoke verification record');
    return res.json();
}
export async function deleteVerificationRecord(id: string) {
    const res = await fetch(`${API_BASE}/verification/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to delete verification record');
    return res.json();
}
export async function fetchAuditLogs() { const res = await fetch(`${API_BASE}/audit`); if (!res.ok) throw new Error(); return res.json(); }


export async function login(data: any) {
    const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Invalid credentials');
    return res.json();
}

export async function changeUserPassword(id: string, data: { currentPassword?: string; newPassword: string }) {
    const res = await fetch(`${API_BASE}/users/${id}/change-password`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update password');
    }
    return res.json();
}

export async function updateUserProfile(id: string, data: any) {
    const res = await fetch(`${API_BASE}/users/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update profile');
    }
    return res.json();
}

export async function fetchFirmSettings() {
    const res = await fetch(`${API_BASE}/users/settings/firm`, {
        headers: getAuthHeaders()
    });
    if (!res.ok) {
        // Fallback to client-side defaults if needed
        return {
            firmName: 'Stalwart Law Consult',
            tagline: 'Barristers, Solicitors & Legal Arbitrators',
            email: 'contact@stalwartlc.com',
            phone: '+234 1 234 5678',
            address: 'Plot 12B, Admiralty Way, Lekki Phase 1, Lagos, Nigeria',
            jurisdiction: 'Federal High Court & Appellate Courts of Nigeria',
            currency: 'NGN',
            cacNumber: 'RC-1049283',
            taxId: 'TIN-92810382-0001',
            logoUrl: ''
        };
    }
    return res.json();
}

export async function updateFirmSettings(data: any) {
    const res = await fetch(`${API_BASE}/users/settings/firm`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update firm configuration');
    }
    return res.json();
}

export async function verifyMfaCode(mfaToken: string, code: string) {
    const res = await fetch(`${API_BASE}/auth/mfa/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mfaToken, code })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Invalid MFA verification code');
    return data;
}

export async function toggleMfa(enabled: boolean) {
    const res = await fetch(`${API_BASE}/auth/mfa/toggle`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ enabled })
    });
    if (!res.ok) throw new Error('Failed to update MFA setting');
    return res.json();
}

export async function fetchEntities(clientId?: string) {
    const qs = clientId ? `?clientId=${encodeURIComponent(clientId)}` : '';
    const res = await fetch(`${API_BASE}/entities${qs}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch entities');
    return res.json();
}

export async function createEntity(data: any) {
    const res = await fetch(`${API_BASE}/entities`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to create entity');
    return res.json();
}

export async function updateEntity(id: string, data: any) {
    const res = await fetch(`${API_BASE}/entities/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to update entity');
    return res.json();
}

export async function migrateDefaultEntities() {
    const res = await fetch(`${API_BASE}/entities/migrate-defaults`, {
        method: 'POST',
        headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to migrate entities');
    return res.json();
}

export async function fetchExternalOrganisations() {
    const res = await fetch(`${API_BASE}/external-organisations`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch external organisations');
    return res.json();
}

export async function createExternalOrganisation(data: any) {
    const res = await fetch(`${API_BASE}/external-organisations`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to create external organisation');
    return res.json();
}

export async function listExternalInvitations() {
    const res = await fetch(`${API_BASE}/external-organisations/invitations`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch invitations');
    return res.json();
}

export async function inviteExternalUser(orgId: string, data: any) {
    const res = await fetch(`${API_BASE}/external-organisations/${orgId}/invite`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data)
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.message || 'Failed to send external invitation');
    return out;
}

export async function revokeExternalInvitation(id: string) {
    const res = await fetch(`${API_BASE}/external-organisations/invitations/${id}/revoke`, {
        method: 'POST',
        headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to revoke invitation');
    return res.json();
}

export async function offboardExternalOrganisation(id: string) {
    const res = await fetch(`${API_BASE}/external-organisations/${id}/offboard`, {
        method: 'POST',
        headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to offboard organisation');
    return res.json();
}

export async function acceptExternalInvitation(data: {
    token: string;
    password: string;
    firstName?: string;
    lastName?: string;
}) {
    const res = await fetch(`${API_BASE}/external-organisations/invitations/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.message || 'Failed to accept invitation');
    return out;
}

// ── Phase 2–5 Legal Ops APIs ────────────────────────────────────────────────

export async function fetchRegulators() {
    const res = await fetch(`${API_BASE}/obligations/regulators`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch regulators');
    return res.json();
}
export async function fetchObligationRules() {
    const res = await fetch(`${API_BASE}/obligations/rules`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch obligation rules');
    return res.json();
}
function buildScopeQs(entityId?: string, clientId?: string) {
    const p = new URLSearchParams();
    if (entityId) p.set('entityId', entityId);
    if (clientId) p.set('clientId', clientId);
    const s = p.toString();
    return s ? `?${s}` : '';
}

export async function fetchObligations(entityId?: string, clientId?: string) {
    const res = await fetch(`${API_BASE}/obligations${buildScopeQs(entityId, clientId)}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch obligations');
    return res.json();
}
export async function createObligation(data: any) {
    const res = await fetch(`${API_BASE}/obligations`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to create obligation');
    return res.json();
}
export async function extendObligation(id: string, newDeadline: string, reason: string) {
    const res = await fetch(`${API_BASE}/obligations/${id}/extend`, { method: 'PATCH', headers: getAuthHeaders(), body: JSON.stringify({ newDeadline, reason }) });
    if (!res.ok) throw new Error('Failed to extend obligation');
    return res.json();
}
export async function closeObligation(id: string, evidenceDocIds: string[], closureNotes?: string) {
    const res = await fetch(`${API_BASE}/obligations/${id}/close`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ evidenceDocIds, closureNotes }) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.message || 'Failed to close obligation');
    return out;
}

export async function fetchStatutoryRegisters(entityId?: string, clientId?: string) {
    const res = await fetch(`${API_BASE}/governance/registers${buildScopeQs(entityId, clientId)}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch statutory registers');
    return res.json();
}
export async function addRegisterEntry(entityId: string, registerType: string, entry: any) {
    const res = await fetch(`${API_BASE}/governance/registers/entry`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ entityId, registerType, entry }) });
    if (!res.ok) throw new Error('Failed to add register entry');
    return res.json();
}
export async function fetchCorporateEvents(entityId?: string, clientId?: string) {
    const res = await fetch(`${API_BASE}/governance/events${buildScopeQs(entityId, clientId)}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch corporate events');
    return res.json();
}
export async function createCorporateEvent(data: any) {
    const res = await fetch(`${API_BASE}/governance/events`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to create corporate event');
    return res.json();
}
export async function verifyCorporateEvent(id: string) {
    const res = await fetch(`${API_BASE}/governance/events/${id}/verify`, { method: 'POST', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to verify corporate event');
    return res.json();
}
export async function fetchBoardMeetings(entityId?: string, clientId?: string) {
    const res = await fetch(`${API_BASE}/governance/meetings${buildScopeQs(entityId, clientId)}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch board meetings');
    return res.json();
}
export async function createBoardMeeting(data: any) {
    const res = await fetch(`${API_BASE}/governance/meetings`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to create board meeting');
    return res.json();
}
export async function updateBoardMeeting(id: string, data: any) {
    const res = await fetch(`${API_BASE}/governance/meetings/${id}`, { method: 'PATCH', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to update board meeting');
    return res.json();
}
export async function convertResolutionToTask(meetingId: string, resIndex: number) {
    const res = await fetch(`${API_BASE}/governance/meetings/${meetingId}/resolutions/${resIndex}/convert-task`, { method: 'POST', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to convert resolution to task');
    return res.json();
}

export async function fetchLicences(entityId?: string, clientId?: string) {
    const res = await fetch(`${API_BASE}/licences${buildScopeQs(entityId, clientId)}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch licences');
    return res.json();
}
export async function createLicence(data: any) {
    const res = await fetch(`${API_BASE}/licences`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to create licence');
    return res.json();
}

export async function fetchContracts(entityId?: string, clientId?: string) {
    const res = await fetch(`${API_BASE}/contracts${buildScopeQs(entityId, clientId)}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch contracts');
    return res.json();
}
export async function createContract(data: any) {
    const res = await fetch(`${API_BASE}/contracts`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to create contract');
    return res.json();
}
export async function recordContractDefault(id: string, data: { curePeriodDays: number; description: string }) {
    const res = await fetch(`${API_BASE}/contracts/${id}/defaults`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to record default notice');
    return res.json();
}

export async function fetchWorkstreams(engagementId?: string) {
    const qs = engagementId ? `?engagementId=${encodeURIComponent(engagementId)}` : '';
    const res = await fetch(`${API_BASE}/workstreams${qs}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch workstreams');
    return res.json();
}
export async function createWorkstream(data: any) {
    const res = await fetch(`${API_BASE}/workstreams`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to create workstream');
    return res.json();
}
export async function publishWorkstream(id: string) {
    const res = await fetch(`${API_BASE}/workstreams/${id}/publish`, { method: 'POST', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to publish workstream');
    return res.json();
}

export async function fetchRisks(entityId?: string, clientId?: string) {
    const res = await fetch(`${API_BASE}/risk${buildScopeQs(entityId, clientId)}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch risks');
    return res.json();
}
export async function createRisk(data: any) {
    const res = await fetch(`${API_BASE}/risk`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to create risk');
    return res.json();
}
export async function fetchExecutiveSummary(entityId?: string, clientId?: string) {
    const res = await fetch(`${API_BASE}/risk/executive-summary${buildScopeQs(entityId, clientId)}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch executive summary');
    return res.json();
}
export async function exportComplianceReport(entityId?: string) {
    const qs = entityId ? `?entityId=${encodeURIComponent(entityId)}` : '';
    const res = await fetch(`${API_BASE}/risk/export-report${qs}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to export compliance report');
    return res.json();
}

export async function fetchRegulatoryUpdates() {
    const res = await fetch(`${API_BASE}/intelligence/updates`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to fetch regulatory updates');
    return res.json();
}
export async function createRegulatoryUpdate(data: any) {
    const res = await fetch(`${API_BASE}/intelligence/updates`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to create regulatory update');
    return res.json();
}
export async function verifyAndActivateRule(id: string) {
    const res = await fetch(`${API_BASE}/intelligence/updates/${id}/verify-and-activate`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({}) });
    if (!res.ok) throw new Error('Failed to activate rule');
    return res.json();
}
export async function fetchIntegrationsStatus() {
    const res = await fetch(`${API_BASE}/intelligence/integrations/status`, { headers: getAuthHeaders() });
    if (!res.ok) return null;
    return res.json();
}

export async function createRegulator(data: any) {
    const res = await fetch(`${API_BASE}/obligations/regulators`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to create regulator');
    return res.json();
}
export async function advanceObligationWorkflow(id: string, workflowStage: string, filingDetails?: any) {
    const res = await fetch(`${API_BASE}/obligations/${id}/workflow`, { method: 'PATCH', headers: getAuthHeaders(), body: JSON.stringify({ workflowStage, filingDetails }) });
    if (!res.ok) throw new Error('Failed to update obligation workflow');
    return res.json();
}
export async function fetchRegulatoryCorrespondence(entityId?: string, clientId?: string) {
    const res = await fetch(`${API_BASE}/obligations/correspondence${buildScopeQs(entityId, clientId)}`, { headers: getAuthHeaders() });
    if (!res.ok) return [];
    return res.json();
}
export async function createRegulatoryCorrespondence(data: any) {
    const res = await fetch(`${API_BASE}/obligations/correspondence`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to log regulatory correspondence');
    return res.json();
}
export async function downloadStatutoryRegistersCsv(entityId?: string, clientId?: string) {
    const res = await fetch(`${API_BASE}/governance/registers/export${buildScopeQs(entityId, clientId)}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to export registers');
    return res.text();
}
export async function downloadBoardPackHtml(meetingId: string) {
    const res = await fetch(`${API_BASE}/governance/meetings/${meetingId}/pack`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to export board pack');
    return res.text();
}
export async function convertResolutionToObligation(meetingId: string, resIndex: number) {
    const res = await fetch(`${API_BASE}/governance/meetings/${meetingId}/resolutions/${resIndex}/convert-obligation`, { method: 'POST', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to convert resolution to obligation');
    return res.json();
}
export async function addLicenceCondition(id: string, data: { title: string; legalDeadline: string; description?: string }) {
    const res = await fetch(`${API_BASE}/licences/${id}/conditions`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to add licence condition');
    return res.json();
}
export async function recordLicenceRenewal(id: string, data: any) {
    const res = await fetch(`${API_BASE}/licences/${id}/renew`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to record licence renewal');
    return res.json();
}
export async function addContractClause(id: string, data: any) {
    const res = await fetch(`${API_BASE}/contracts/${id}/clauses`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to add contract clause');
    return res.json();
}
export async function addContractIssue(id: string, data: any) {
    const res = await fetch(`${API_BASE}/contracts/${id}/issues`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to add contract issue');
    return res.json();
}
export async function addContractChecklistItem(id: string, data: any) {
    const res = await fetch(`${API_BASE}/contracts/${id}/checklist`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to add checklist item');
    return res.json();
}
export async function toggleContractChecklistItem(id: string, itemIndex: number, status: string) {
    const res = await fetch(`${API_BASE}/contracts/${id}/checklist/${itemIndex}`, { method: 'PATCH', headers: getAuthHeaders(), body: JSON.stringify({ status }) });
    if (!res.ok) throw new Error('Failed to update checklist item');
    return res.json();
}
export async function sendMeetingForESignature(id: string, data: { status?: 'sent' | 'signed'; executedMinutesUrl?: string }) {
    const res = await fetch(`${API_BASE}/governance/meetings/${id}/esign`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to update e-signature status');
    return res.json();
}
export async function fetchLeadCounselDashboard(matterId: string) {
    const res = await fetch(`${API_BASE}/workstreams/dashboard/${matterId}`, { headers: getAuthHeaders() });
    if (!res.ok) return null;
    return res.json();
}
export async function addWorkstreamMilestone(id: string, data: any) {
    const res = await fetch(`${API_BASE}/workstreams/${id}/milestones`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to add milestone');
    return res.json();
}
export async function updateWorkstreamMilestone(id: string, idx: number, data: any) {
    const res = await fetch(`${API_BASE}/workstreams/${id}/milestones/${idx}`, { method: 'PATCH', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to update milestone');
    return res.json();
}
export async function updateWorkstreamFees(id: string, data: any) {
    const res = await fetch(`${API_BASE}/workstreams/${id}/fees`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to update workstream fees');
    return res.json();
}
export async function addWorkstreamCoordinationMeeting(id: string, data: any) {
    const res = await fetch(`${API_BASE}/workstreams/${id}/meetings`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to schedule coordination meeting');
    return res.json();
}
export async function offboardCollaborativeMandate(matterId: string) {
    const res = await fetch(`${API_BASE}/workstreams/offboard-mandate/${matterId}`, { method: 'POST', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to offboard mandate');
    return res.json();
}
export async function exportMandateCloseout(matterId: string) {
    const res = await fetch(`${API_BASE}/workstreams/closeout/${matterId}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to export mandate close-out');
    return res.json();
}
export async function nominateExternalMember(data: any) {
    const res = await fetch(`${API_BASE}/external-organisations/nominate`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to nominate team member');
    return res.json();
}
export async function approveExternalNomination(id: string) {
    const res = await fetch(`${API_BASE}/external-organisations/invitations/${id}/approve`, { method: 'POST', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to approve nomination');
    return res.json();
}
export async function reviewDocument(id: string, reviewStatus: string, comment?: string) {
    const res = await fetch(`${API_BASE}/documents/${id}/review`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ reviewStatus, comment }) });
    if (!res.ok) throw new Error('Failed to review document');
    return res.json();
}
export async function publishDocumentToClient(id: string) {
    const res = await fetch(`${API_BASE}/documents/${id}/publish`, { method: 'POST', headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Failed to publish document');
    return res.json();
}
export async function postScopedMessage(data: any) {
    const res = await fetch(`${API_BASE}/communications`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
    if (!res.ok) throw new Error('Failed to send scoped message');
    return res.json();
}

