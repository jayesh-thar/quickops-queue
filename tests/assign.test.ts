import { describe, expect, it } from "vitest";
import { compareRequests, computeAssignments } from "@/lib/assign";
import type { Agent, QueueRequest } from "@/lib/types";

const seedAgents: Agent[] = [
    { id: "A1", name: "Anika", skills: ["api", "ui"], capacityPoints: 4 },
    { id: "A2", name: "Dev", skills: ["api", "data"], capacityPoints: 5 },
    { id: "A3", name: "Mira", skills: ["ui", "data"], capacityPoints: 3 },
];

const seedRequests: QueueRequest[] = [
    { id: "R101", title: "Production API timeout", priority: 1, createdAt: "2026-11-10T09:00:00Z", skill: "api", effortPoints: 3, assignedAgentId: null, unassignedReason: null },
    { id: "R102", title: "Dashboard layout broken", priority: 2, createdAt: "2026-11-10T09:10:00Z", skill: "ui", effortPoints: 2, assignedAgentId: null, unassignedReason: null },
    { id: "R103", title: "Daily export failing", priority: 1, createdAt: "2026-11-10T09:20:00Z", skill: "data", effortPoints: 2, assignedAgentId: null, unassignedReason: null },
    { id: "R104", title: "Add API filter", priority: 3, createdAt: "2026-11-10T09:30:00Z", skill: "api", effortPoints: 1, assignedAgentId: null, unassignedReason: null },
    { id: "R105", title: "Security review request", priority: 1, createdAt: "2026-11-10T09:40:00Z", skill: "security", effortPoints: 1, assignedAgentId: null, unassignedReason: null },
    { id: "R106", title: "API retry handling", priority: 2, createdAt: "2026-11-10T09:50:00Z", skill: "api", effortPoints: 3, assignedAgentId: null, unassignedReason: null },
    { id: "R107", title: "Mobile navigation issue", priority: 2, createdAt: "2026-11-10T10:00:00Z", skill: "ui", effortPoints: 2, assignedAgentId: null, unassignedReason: null },
    { id: "R108", title: "Data cleanup", priority: 2, createdAt: "2026-11-10T10:10:00Z", skill: "data", effortPoints: 3, assignedAgentId: null, unassignedReason: null },
    { id: "R109", title: "Export field mapping", priority: 3, createdAt: "2026-11-10T10:20:00Z", skill: "data", effortPoints: 1, assignedAgentId: null, unassignedReason: null },
];

describe("compareRequests", () => {
    it("sorts by priority ascending, then createdAt ascending, then id ascending", () => {
        const items: QueueRequest[] = [
            { ...seedRequests[0], id: "R202", priority: 2, createdAt: "2026-11-10T09:00:00Z" },
            { ...seedRequests[0], id: "R201", priority: 2, createdAt: "2026-11-10T09:00:00Z" },
            { ...seedRequests[0], id: "R200", priority: 2, createdAt: "2026-11-10T08:59:00Z" },
            { ...seedRequests[0], id: "R199", priority: 1, createdAt: "2026-11-10T11:00:00Z" },
        ];

        expect([...items].sort(compareRequests).map((r) => r.id)).toEqual([
            "R199",
            "R200",
            "R201",
            "R202",
        ]);
    });
});

describe("computeAssignments", () => {
    it("assigns seed requests deterministically including reasons and tie-break", () => {
        const decisions = computeAssignments(seedAgents, seedRequests);
        const byId = new Map(decisions.map((d) => [d.requestId, d]));

        expect(byId.get("R101")?.assignedAgentId).toBe("A2");
        expect(byId.get("R103")?.assignedAgentId).toBe("A3");
        expect(byId.get("R105")?.unassignedReason).toBe("no_matching_skill");
        expect(byId.get("R102")?.assignedAgentId).toBe("A1");
        expect(byId.get("R106")?.unassignedReason).toBe("no_capacity");
        expect(byId.get("R107")?.assignedAgentId).toBe("A1");
        expect(byId.get("R108")?.unassignedReason).toBe("no_capacity");
        expect(byId.get("R104")?.assignedAgentId).toBe("A2");
        expect(byId.get("R109")?.assignedAgentId).toBe("A2");
    });

    it("records no_matching_skill when no agent has the required skill", () => {
        const decisions = computeAssignments(seedAgents, [
            { ...seedRequests[4], id: "R300" },
        ]);
        expect(decisions[0].unassignedReason).toBe("no_matching_skill");
    });

    it("records no_capacity when skilled agents lack remaining capacity", () => {
        const decisions = computeAssignments(
            [{ id: "A1", name: "Anika", skills: ["api"], capacityPoints: 4 }],
            [
                { ...seedRequests[0], id: "R301", effortPoints: 3, assignedAgentId: "A1" },
                { ...seedRequests[0], id: "R302", effortPoints: 2, assignedAgentId: null },
            ]
        );
        expect(decisions).toEqual([
            { requestId: "R302", assignedAgentId: null, unassignedReason: "no_capacity" },
        ]);
    });

    it("breaks ties using lowest agent ID", () => {
        const decisions = computeAssignments(
            [
                { id: "A3", name: "Mira", skills: ["data"], capacityPoints: 4 },
                { id: "A2", name: "Dev", skills: ["data"], capacityPoints: 4 },
            ],
            [{ ...seedRequests[2], id: "R303", effortPoints: 2 }]
        );
        expect(decisions[0].assignedAgentId).toBe("A2");
    });

    it("never reassigns already assigned requests", () => {
        const decisions = computeAssignments(seedAgents, [
            { ...seedRequests[0], assignedAgentId: "A1" },
        ]);
        expect(decisions).toEqual([]);
    });
});