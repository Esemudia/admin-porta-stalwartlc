import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { acceptExternalInvitation } from "../../api";
import { saveSession } from "../../auth";

export default function ExternalInviteAccept() {
    const { token } = useParams<{ token: string }>();
    const navigate = useNavigate();
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!token) return;
        setError("");
        setLoading(true);
        try {
            const res = await acceptExternalInvitation({
                token,
                password,
                firstName,
                lastName,
            });
            saveSession({
                role: res.user.role,
                name: res.user.name,
                email: res.user.email,
                token: res.access_token,
                userId: res.user.id,
                organisationId: res.user.organisationId,
            });
            navigate("/internal/dashboard", { replace: true });
        } catch (err: any) {
            setError(err.message || "Unable to accept invitation.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--background)] text-[var(--foreground)]">
            <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 shadow-lg space-y-4">
                <h1 className="font-serif text-2xl font-semibold">Accept External Collaboration Invite</h1>
                <p className="text-xs text-[var(--muted-foreground)]">
                    Set your password (minimum 8 characters) to access your scoped Stalwart Law Consult engagements.
                </p>
                {error && (
                    <div className="p-3 rounded bg-red-500/10 border border-red-500/30 text-xs text-red-500">
                        {error}
                    </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                        <input
                            placeholder="First Name"
                            value={firstName}
                            onChange={e => setFirstName(e.target.value)}
                            className="px-3 py-2 text-sm border rounded border-[var(--border)] bg-[var(--background)]"
                        />
                        <input
                            placeholder="Last Name"
                            value={lastName}
                            onChange={e => setLastName(e.target.value)}
                            className="px-3 py-2 text-sm border rounded border-[var(--border)] bg-[var(--background)]"
                        />
                    </div>
                    <input
                        required
                        type="password"
                        minLength={8}
                        placeholder="Create Password (min 8 chars)*"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        className="w-full px-3 py-2 text-sm border rounded border-[var(--border)] bg-[var(--background)]"
                    />
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 bg-[var(--primary)] text-white text-sm font-medium rounded hover:brightness-110"
                    >
                        {loading ? "Activating Account..." : "Activate & Sign In"}
                    </button>
                </form>
            </div>
        </div>
    );
}
