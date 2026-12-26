"use client";

import { useMemo, useState } from "react";
import type {
    AgentWithLoad,
    AssignmentSummary,
    QueueRequest,
    Skill,
    UnassignedReason,
} from "@/lib/types";
import { SKILLS } from "@/lib/types";

interface QueueBoardProps {
    initialAgents: AgentWithLoad[];
    initialRequests: QueueRequest[];
}

const PRIORITY_STYLES: Record<number, { label: string; className: string }> = {
    1: {
        label: "P1 · High",
        className: "bg-red-50 text-red-700 border-red-200",
    },
    2: {
        label: "P2 · Medium",
        className: "bg-amber-50 text-amber-800 border-amber-200",
    },
    3: {
        label: "P3 · Low",
        className: "bg-slate-100 text-slate-700 border-slate-200",
    },
};

const REASON_LABELS: Record<UnassignedReason, string> = {
    no_matching_skill: "No matching skill",
    no_capacity: "No capacity",
};

function formatUtcTimestamp(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

export function QueueBoard({
    initialAgents,
    initialRequests,
}: QueueBoardProps) {
    const [agents, setAgents] = useState<AgentWithLoad[]>(initialAgents);
    const [requests, setRequests] = useState<QueueRequest[]>(initialRequests);

    const [priorityFilter, setPriorityFilter] = useState<string>("all");
    const [statusFilter, setStatusFilter] = useState<string>("all");

    const [isAssigning, setIsAssigning] = useState(false);
    const [lastSummary, setLastSummary] = useState<AssignmentSummary | null>(
        null
    );
    const [bannerError, setBannerError] = useState<string | null>(null);

    // Add request form state
    const [title, setTitle] = useState("");
    const [priority, setPriority] = useState("2");
    const [skill, setSkill] = useState<Skill>("api");
    const [effortPoints, setEffortPoints] = useState("2");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [formSuccess, setFormSuccess] = useState<string | null>(null);

    const agentNameById = useMemo(() => {
        const map = new Map<string, string>();
        for (const agent of agents) {
            map.set(agent.id, agent.name);
        }
        return map;
    }, [agents]);

    const filteredRequests = useMemo(() => {
        return requests.filter((req) => {
            if (priorityFilter !== "all" && String(req.priority) !== priorityFilter) {
                return false;
            }
            if (statusFilter === "assigned" && req.assignedAgentId === null) {
                return false;
            }
            if (statusFilter === "unassigned" && req.assignedAgentId !== null) {
                return false;
            }
            return true;
        });
    }, [requests, priorityFilter, statusFilter]);

    const counts = useMemo(() => {
        const assigned = requests.filter((r) => r.assignedAgentId !== null).length;
        return {
            total: requests.length,
            assigned,
            unassigned: requests.length - assigned,
        };
    }, [requests]);

    async function refreshData() {
        const [agentsRes, requestsRes] = await Promise.all([
            fetch("/api/agents", { cache: "no-store" }),
            fetch("/api/requests", { cache: "no-store" }),
        ]);

        if (!agentsRes.ok || !requestsRes.ok) {
            throw new Error("Failed to refresh queue data.");
        }

        const agentsData = (await agentsRes.json()) as { agents: AgentWithLoad[] };
        const requestsData = (await requestsRes.json()) as {
            requests: QueueRequest[];
        };

        setAgents(agentsData.agents);
        setRequests(requestsData.requests);
    }

    async function handleRunAssignment() {
        setIsAssigning(true);
        setBannerError(null);
        setFormSuccess(null);

        try {
            const res = await fetch("/api/assign", { method: "POST" });
            const data = await res.json();

            if (!res.ok) {
                setBannerError(data.error || "Could not run assignment.");
                return;
            }

            setAgents(data.agents);
            setRequests(data.requests);
            setLastSummary(data.summary);
        } catch {
            setBannerError("Network error while running assignment. Please retry.");
        } finally {
            setIsAssigning(false);
        }
    }

    async function handleCreateRequest(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setFormError(null);
        setFieldErrors({});
        setFormSuccess(null);

        const trimmedTitle = title.trim();
        const numericPriority = Number(priority);
        const numericEffort = Number(effortPoints);

        const localErrors: Record<string, string> = {};
        if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
            localErrors.title = "Title must be between 3 and 120 characters.";
        }
        if (![1, 2, 3].includes(numericPriority)) {
            localErrors.priority = "Priority must be 1, 2, or 3.";
        }
        if (!Number.isInteger(numericEffort) || numericEffort < 1 || numericEffort > 5) {
            localErrors.effortPoints = "Effort must be a whole number from 1 to 5.";
        }

        if (Object.keys(localErrors).length > 0) {
            setFieldErrors(localErrors);
            setFormError("Please fix the highlighted fields.");
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await fetch("/api/requests", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: trimmedTitle,
                    priority: numericPriority,
                    skill,
                    effortPoints: numericEffort,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                setFormError(data.error || "Could not add request.");
                if (data.details) {
                    setFieldErrors(data.details);
                }
                return;
            }

            await refreshData();
            setTitle("");
            setPriority("2");
            setSkill("api");
            setEffortPoints("2");
            setFormSuccess(`Added ${data.request.id} ("${data.request.title}") as unassigned.`);
        } catch {
            setFormError("Network error while adding request. Please retry.");
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                        QuickOps
                    </p>
                    <h1 className="text-2xl font-semibold text-slate-900">Ops Queue</h1>
                    <p className="mt-1 text-sm text-slate-600">
                        {counts.total} requests · {counts.assigned} assigned ·{" "}
                        {counts.unassigned} unassigned
                    </p>
                </div>
                <button
                    type="button"
                    onClick={handleRunAssignment}
                    disabled={isAssigning}
                    className="inline-flex items-center justify-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {isAssigning ? "Running assignment..." : "Run assignment"}
                </button>
            </header>

            {/* Assignment result feedback */}
            {bannerError && (
                <div
                    role="alert"
                    className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                    {bannerError}
                </div>
            )}

            {lastSummary && (
                <div
                    role="status"
                    className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
                >
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                            <p className="font-medium">
                                {lastSummary.assignedCount === 0
                                    ? "No new assignments made. Existing assignments were left unchanged."
                                    : `Assigned ${lastSummary.assignedCount} request${lastSummary.assignedCount === 1 ? "" : "s"
                                    } (${lastSummary.assignedIds.join(", ")}).`}
                            </p>
                            {lastSummary.unassigned.length > 0 && (
                                <p className="mt-1 text-emerald-800">
                                    Left unassigned ({lastSummary.unassigned.length}):{" "}
                                    {lastSummary.unassigned
                                        .map((item) => `${item.id} (${item.reason})`)
                                        .join(", ")}
                                </p>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => setLastSummary(null)}
                            className="self-start text-xs font-medium text-emerald-800 underline hover:text-emerald-950"
                        >
                            Dismiss
                        </button>
                    </div>
                </div>
            )}

            {/* Agent capacity cards */}
            <section aria-label="Agent capacity">
                <h2 className="mb-3 text-sm font-medium text-slate-700">Agents</h2>
                <div className="grid gap-3 sm:grid-cols-3">
                    {agents.map((agent) => {
                        const pct =
                            agent.capacityPoints > 0
                                ? Math.min(100, Math.round((agent.usedPoints / agent.capacityPoints) * 100))
                                : 0;
                        return (
                            <div
                                key={agent.id}
                                className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <span className="font-mono text-xs text-slate-500">
                                            {agent.id}
                                        </span>
                                        <h3 className="text-sm font-semibold text-slate-900">
                                            {agent.name}
                                        </h3>
                                    </div>
                                    <span className="text-xs font-medium text-slate-600">
                                        {agent.remainingPoints} / {agent.capacityPoints} free
                                    </span>
                                </div>

                                <div className="mt-2 flex flex-wrap gap-1.5">
                                    {agent.skills.map((s) => (
                                        <span
                                            key={s}
                                            className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                                        >
                                            {s}
                                        </span>
                                    ))}
                                </div>

                                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                    <div
                                        className={`h-full transition-all ${pct >= 100 ? "bg-amber-500" : "bg-slate-800"
                                            }`}
                                        style={{ width: `${pct}%` }}
                                    />
                                </div>
                                <p className="mt-1 text-xs text-slate-500">
                                    {agent.usedPoints} used of {agent.capacityPoints} points
                                </p>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* Add request form */}
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                <h2 className="text-sm font-semibold text-slate-900">Add a request</h2>
                <form
                    onSubmit={handleCreateRequest}
                    noValidate
                    className="mt-3 grid gap-3 sm:grid-cols-12"
                >
                    <div className="sm:col-span-5">
                        <label
                            htmlFor="req-title"
                            className="block text-xs font-medium text-slate-700"
                        >
                            Title
                        </label>
                        <input
                            id="req-title"
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. Fix webhook timeout"
                            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none"
                        />
                        {fieldErrors.title && (
                            <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
                        )}
                    </div>

                    <div className="sm:col-span-2">
                        <label
                            htmlFor="req-priority"
                            className="block text-xs font-medium text-slate-700"
                        >
                            Priority
                        </label>
                        <select
                            id="req-priority"
                            value={priority}
                            onChange={(e) => setPriority(e.target.value)}
                            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                        >
                            <option value="1">1 (High)</option>
                            <option value="2">2 (Medium)</option>
                            <option value="3">3 (Low)</option>
                        </select>
                        {fieldErrors.priority && (
                            <p className="mt-1 text-xs text-red-600">{fieldErrors.priority}</p>
                        )}
                    </div>

                    <div className="sm:col-span-2">
                        <label
                            htmlFor="req-skill"
                            className="block text-xs font-medium text-slate-700"
                        >
                            Skill
                        </label>
                        <select
                            id="req-skill"
                            value={skill}
                            onChange={(e) => setSkill(e.target.value as Skill)}
                            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                        >
                            {SKILLS.map((s) => (
                                <option key={s} value={s}>
                                    {s}
                                </option>
                            ))}
                        </select>
                        {fieldErrors.skill && (
                            <p className="mt-1 text-xs text-red-600">{fieldErrors.skill}</p>
                        )}
                    </div>

                    <div className="sm:col-span-1">
                        <label
                            htmlFor="req-effort"
                            className="block text-xs font-medium text-slate-700"
                        >
                            Effort
                        </label>
                        <input
                            id="req-effort"
                            type="number"
                            min={1}
                            max={5}
                            value={effortPoints}
                            onChange={(e) => setEffortPoints(e.target.value)}
                            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                        />
                        {fieldErrors.effortPoints && (
                            <p className="mt-1 text-xs text-red-600">
                                {fieldErrors.effortPoints}
                            </p>
                        )}
                    </div>

                    <div className="flex items-end sm:col-span-2">
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {isSubmitting ? "Adding..." : "Add request"}
                        </button>
                    </div>
                </form>

                {formError && (
                    <p role="alert" className="mt-3 text-sm text-red-700">
                        {formError}
                    </p>
                )}
                {formSuccess && (
                    <p role="status" className="mt-3 text-sm text-emerald-700">
                        {formSuccess}
                    </p>
                )}
            </section>

            {/* Filters + Queue */}
            <section className="rounded-lg border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">
                        Queue ({filteredRequests.length})
                    </h2>

                    <div className="flex flex-wrap gap-3">
                        <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                            Priority
                            <select
                                value={priorityFilter}
                                onChange={(e) => setPriorityFilter(e.target.value)}
                                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                            >
                                <option value="all">All</option>
                                <option value="1">P1 (High)</option>
                                <option value="2">P2 (Medium)</option>
                                <option value="3">P3 (Low)</option>
                            </select>
                        </label>

                        <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                            Assignment
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                            >
                                <option value="all">All</option>
                                <option value="assigned">Assigned</option>
                                <option value="unassigned">Unassigned</option>
                            </select>
                        </label>
                    </div>
                </div>

                {filteredRequests.length === 0 ? (
                    <p className="p-6 text-center text-sm text-slate-500">
                        No requests match the selected filters.
                    </p>
                ) : (
                    <>
                        {/* Desktop table */}
                        <div className="hidden overflow-x-auto md:block">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">ID</th>
                                        <th className="px-4 py-3">Request</th>
                                        <th className="px-4 py-3">Priority</th>
                                        <th className="px-4 py-3">Skill</th>
                                        <th className="px-4 py-3">Effort</th>
                                        <th className="px-4 py-3">Created</th>
                                        <th className="px-4 py-3">Assignment / Reason</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredRequests.map((req) => {
                                        const pStyle = PRIORITY_STYLES[req.priority];
                                        return (
                                            <tr key={req.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 font-mono text-xs text-slate-600">
                                                    {req.id}
                                                </td>
                                                <td className="px-4 py-3 font-medium text-slate-900">
                                                    {req.title}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span
                                                        className={`inline-flex rounded border px-2 py-0.5 text-xs font-medium ${pStyle.className}`}
                                                    >
                                                        {pStyle.label}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                                                        {req.skill}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-slate-700">
                                                    {req.effortPoints} pt
                                                    {req.effortPoints === 1 ? "" : "s"}
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                                                    {formatUtcTimestamp(req.createdAt)}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {req.assignedAgentId ? (
                                                        <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                                                            {req.assignedAgentId} ·{" "}
                                                            {agentNameById.get(req.assignedAgentId) ??
                                                                req.assignedAgentId}
                                                        </span>
                                                    ) : req.unassignedReason ? (
                                                        <span
                                                            title={req.unassignedReason}
                                                            className="inline-flex rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800"
                                                        >
                                                            {REASON_LABELS[req.unassignedReason]} (
                                                            {req.unassignedReason})
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs text-slate-500">
                                                            Unassigned
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile stacked cards */}
                        <ul className="divide-y divide-slate-200 md:hidden">
                            {filteredRequests.map((req) => {
                                const pStyle = PRIORITY_STYLES[req.priority];
                                return (
                                    <li key={req.id} className="space-y-2 p-4">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <span className="font-mono text-xs text-slate-500">
                                                    {req.id}
                                                </span>
                                                <h3 className="text-sm font-medium text-slate-900">
                                                    {req.title}
                                                </h3>
                                            </div>
                                            <span
                                                className={`shrink-0 rounded border px-2 py-0.5 text-xs font-medium ${pStyle.className}`}
                                            >
                                                {pStyle.label}
                                            </span>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                                            <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                                                {req.skill}
                                            </span>
                                            <span>
                                                {req.effortPoints} pt{req.effortPoints === 1 ? "" : "s"}
                                            </span>
                                            <span className="text-slate-400">·</span>
                                            <span>{formatUtcTimestamp(req.createdAt)}</span>
                                        </div>

                                        <div>
                                            {req.assignedAgentId ? (
                                                <span className="inline-flex rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                                                    Assigned to {req.assignedAgentId} ·{" "}
                                                    {agentNameById.get(req.assignedAgentId) ??
                                                        req.assignedAgentId}
                                                </span>
                                            ) : req.unassignedReason ? (
                                                <span className="inline-flex rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                                                    {REASON_LABELS[req.unassignedReason]} (
                                                    {req.unassignedReason})
                                                </span>
                                            ) : (
                                                <span className="text-xs text-slate-500">
                                                    Unassigned
                                                </span>
                                            )}
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </>
                )}
            </section>
        </div>
    );
}