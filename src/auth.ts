// ─── Auth module ────────────────────────────────────────────────────────────
// Stores the authenticated session in sessionStorage so it survives
// page refreshes within the same browser tab, but clears automatically
// when the tab is closed.

export type UserRole =
    | "client"
    | "lawyer"
    | "front_desk"
    | "exec_secretary"
    | "super_admin"
    | "external_partner"
    | "external_adviser"
    | "auditor";

export interface AuthSession {
    role: UserRole;
    name: string;
    email: string;
    token?: string;
    userId?: string;
    twoFactorEnabled?: boolean;
    organisationId?: string;
    avatarUrl?: string;
    phone?: string;
    title?: string;
    department?: string;
    firstName?: string;
    lastName?: string;
    barNumber?: string;
    bio?: string;
}

const SESSION_KEY = "slc_session";
const PERMISSIONS_STORAGE_KEY = "slc_role_permissions";

// ── Normalization helper ─────────────────────────────────────────────────────

export function normalizeRole(role?: string): UserRole {
    if (!role) return "front_desk";
    const r = role.toLowerCase().trim();
    if (r === "super_admin" || r === "superadmin" || r === "admin" || r === "managing_partner") {
        return "super_admin";
    }
    if (r === "lawyer" || r === "associate" || r === "counsel" || r === "partner" || r === "advocate") {
        return "lawyer";
    }
    if (r === "exec_secretary" || r === "secretary" || r === "admin_secretary") {
        return "exec_secretary";
    }
    if (r === "front_desk" || r === "receptionist") {
        return "front_desk";
    }
    if (r === "client") {
        return "client";
    }
    if (r === "external_partner") {
        return "external_partner";
    }
    if (r === "external_adviser") {
        return "external_adviser";
    }
    if (r === "auditor") {
        return "auditor";
    }
    return "lawyer";
}

// ── Default Role Permissions Map ─────────────────────────────────────────────
// Rule: What a role does NOT have permission to access will NOT appear on the menu.

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, string[]> = {
    super_admin: [
        "dashboard",
        "clients",
        "matters",
        "documents",
        "tasks",
        "calendar",
        "communications",
        "billing",
        "reports",
        "verification",
        "archive",
        "administration",
        "governance",
        "obligations",
        "licences",
        "contracts",
        "risk",
        "settings",
    ],
    lawyer: [
        "dashboard",
        "clients",
        "matters",
        "documents",
        "tasks",
        "calendar",
        "governance",
        "obligations",
        "licences",
        "contracts",
        "risk",
        "communications",
        "verification",
        "settings",
    ],
    exec_secretary: [
        "dashboard",
        "clients",
        "matters",
        "documents",
        "tasks",
        "calendar",
        "communications",
        "archive",
        "administration",
        "settings",
    ],
    front_desk: [
        "dashboard",
        "clients",
        "tasks",
        "calendar",
        "communications",
        "settings",
    ],
    client: [
        "dashboard",
        "matters",
        "documents",
        "calendar",
        "communications",
    ],
    external_partner: [
        "dashboard",
        "matters",
        "documents",
        "tasks",
        "settings",
    ],
    external_adviser: [
        "dashboard",
        "matters",
        "documents",
        "tasks",
        "settings",
    ],
    auditor: [
        "dashboard",
        "matters",
        "documents",
        "reports",
        "governance",
        "obligations",
        "licences",
        "contracts",
        "risk",
        "settings",
    ],
};

// ── Persistence helpers ──────────────────────────────────────────────────────

let memorySessionFallback: AuthSession | null = null;

export function getSession(): AuthSession | null {
    try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (!raw) return memorySessionFallback;
        const parsed = JSON.parse(raw) as AuthSession;
        if (!parsed?.token) return null;
        return parsed;
    } catch {
        return memorySessionFallback?.token ? memorySessionFallback : null;
    }
}

export function saveSession(session: AuthSession): void {
    memorySessionFallback = session;
    try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
        // Fallback to in-memory session when storage is restricted (e.g. Safari Private Mode)
    }
    window.dispatchEvent(new Event("slc-auth-change"));
}

export function clearSession(): void {
    memorySessionFallback = null;
    try {
        sessionStorage.removeItem(SESSION_KEY);
    } catch {
        // Ignore storage errors
    }
    window.dispatchEvent(new Event("slc-auth-change"));
}

// ── Role Permissions Accessors & Modifiers ───────────────────────────────────

export function getAllRolePermissions(): Record<UserRole, string[]> {
    try {
        const raw = localStorage.getItem(PERMISSIONS_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") {
                const ensureStaffSettings = (list: any[], fallback: string[]) => {
                    const arr = Array.isArray(list) ? [...list] : [...fallback];
                    if (!arr.includes("settings")) arr.push("settings");
                    return arr;
                };

                return {
                    super_admin: ensureStaffSettings(parsed.super_admin, DEFAULT_ROLE_PERMISSIONS.super_admin),
                    lawyer: ensureStaffSettings(parsed.lawyer, DEFAULT_ROLE_PERMISSIONS.lawyer),
                    exec_secretary: ensureStaffSettings(parsed.exec_secretary, DEFAULT_ROLE_PERMISSIONS.exec_secretary),
                    front_desk: ensureStaffSettings(parsed.front_desk, DEFAULT_ROLE_PERMISSIONS.front_desk),
                    external_partner: ensureStaffSettings(parsed.external_partner, DEFAULT_ROLE_PERMISSIONS.external_partner),
                    external_adviser: ensureStaffSettings(parsed.external_adviser, DEFAULT_ROLE_PERMISSIONS.external_adviser),
                    auditor: ensureStaffSettings(parsed.auditor, DEFAULT_ROLE_PERMISSIONS.auditor),
                    // Client MUST NEVER have settings
                    client: Array.isArray(parsed.client) ? parsed.client.filter((x: string) => x !== "settings") : DEFAULT_ROLE_PERMISSIONS.client,
                };
            }
        }
    } catch {
        // Fallback to defaults if parsing fails
    }
    return { ...DEFAULT_ROLE_PERMISSIONS };
}

export function getRolePermissions(role?: string): string[] {
    const norm = normalizeRole(role);
    const all = getAllRolePermissions();
    return all[norm] || DEFAULT_ROLE_PERMISSIONS[norm] || ["dashboard"];
}

export function saveRolePermissions(role: UserRole, permissions: string[]): void {
    try {
        const all = getAllRolePermissions();
        all[role] = permissions;
        localStorage.setItem(PERMISSIONS_STORAGE_KEY, JSON.stringify(all));
        window.dispatchEvent(new Event("slc-permissions-change"));
    } catch (e) {
        console.error("Failed to save role permissions:", e);
    }
}

export function resetRolePermissions(): void {
    try {
        localStorage.removeItem(PERMISSIONS_STORAGE_KEY);
        window.dispatchEvent(new Event("slc-permissions-change"));
    } catch (e) {
        console.error("Failed to reset role permissions:", e);
    }
}

/**
 * Returns true if the specified role is permitted to access the navigation item ID.
 * If false, this module must NOT appear on the navigation menu.
 */
export function canAccessNav(role?: string, navId?: string): boolean {
    if (!navId) return true;
    const permissions = getRolePermissions(role);
    return permissions.includes(navId);
}

/**
 * Returns true if the user's role allows access to the provided internal route pathname.
 * Handles subroutes like "/internal/matters/123" by mapping to "matters".
 */
export function canAccessPortal(pathname?: string, role?: string): boolean {
    if (!pathname || pathname === "/internal" || pathname === "/internal/") return true;
    const match = pathname.match(/^\/internal\/([^/?#]+)/);
    if (!match) return true;
    const moduleName = match[1];
    return canAccessNav(role, moduleName);
}

// ── Portal URL mapping ───────────────────────────────────────────────────────
export function portalForRole(_role?: UserRole): string {
    return "/internal";
}

export function getAuthenticatedFileUrl(url?: string | null): string {
    if (!url) return "";
    const token = getSession()?.token;
    if (!token || !url.includes("/api/v1/documents/serve/")) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}token=${encodeURIComponent(token)}`;
}

const PUBLIC_API_PATHS = [
    "/auth/login",
    "/auth/mfa/verify",
    "/clients/login",
    "/clients/forgot-password",
    "/clients/reset-password",
    "/external-organisations/invitations/accept",
];

let fetchPatched = false;
export function installAuthFetch(): void {
    if (fetchPatched || typeof window === "undefined") return;
    fetchPatched = true;
    const nativeFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        const isApiCall = url.includes("/api/v1/");
        const isPublic = PUBLIC_API_PATHS.some((p) => url.includes(p));

        if (isApiCall && !isPublic) {
            const session = getSession();
            if (session?.token) {
                const headers = new Headers(
                    init?.headers || (input instanceof Request ? input.headers : undefined),
                );
                if (!headers.has("Authorization")) {
                    headers.set("Authorization", `Bearer ${session.token}`);
                }
                init = { ...init, headers };
            }
        }

        const response = await nativeFetch(input, init);
        if (response.status === 401 && isApiCall && !isPublic) {
            clearSession();
            if (!window.location.pathname.startsWith("/login")) {
                window.location.href = "/login";
            }
        }
        return response;
    };
}

