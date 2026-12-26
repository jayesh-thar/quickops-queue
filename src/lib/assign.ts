import type { Agent, AssignmentDecision, QueueRequest } from "./types";


export function compareRequests(a: QueueRequest, b: QueueRequest): number {
    if (a.priority !== b.priority) {
        return a.priority - b.priority;
    }

    const timeA = Date.parse(a.createdAt);
    const timeB = Date.parse(b.createdAt);
    if (timeA !== timeB) {
        return timeA - timeB;
    }

    return a.id.localeCompare(b.id);
}


export function computeAssignments(
    agents: Agent[],
    requests: QueueRequest[]
): AssignmentDecision[] {
    // Start with remaining capacity after accounting for all existing assignments
    const remainingByAgent = new Map<string, number>();
    for (const agent of agents) {
        remainingByAgent.set(agent.id, agent.capacityPoints);
    }

    for (const req of requests) {
        if (req.assignedAgentId !== null) {
            const current = remainingByAgent.get(req.assignedAgentId);
            if (current !== undefined) {
                remainingByAgent.set(req.assignedAgentId, current - req.effortPoints);
            }
        }
    }

    const unassigned = requests
        .filter((req) => req.assignedAgentId === null)
        .sort(compareRequests);

    const decisions: AssignmentDecision[] = [];

    for (const req of unassigned) {
        const skilledAgents = agents.filter((agent) =>
            agent.skills.includes(req.skill)
        );

        if (skilledAgents.length === 0) {
            decisions.push({
                requestId: req.id,
                assignedAgentId: null,
                unassignedReason: "no_matching_skill",
            });
            continue;
        }

        const eligibleAgents = skilledAgents.filter((agent) => {
            const remaining = remainingByAgent.get(agent.id) ?? 0;
            return remaining >= req.effortPoints;
        });

        if (eligibleAgents.length === 0) {
            decisions.push({
                requestId: req.id,
                assignedAgentId: null,
                unassignedReason: "no_capacity",
            });
            continue;
        }

        // Picking eligible agent with the most capacity left after taking this request
        // Break ties by lowest agent ID.
        eligibleAgents.sort((a, b) => {
            const afterA = (remainingByAgent.get(a.id) ?? 0) - req.effortPoints;
            const afterB = (remainingByAgent.get(b.id) ?? 0) - req.effortPoints;
            if (afterA !== afterB) {
                return afterB - afterA;
            }
            return a.id.localeCompare(b.id);
        });

        const chosen = eligibleAgents[0];
        const currentRemaining = remainingByAgent.get(chosen.id) ?? 0;
        remainingByAgent.set(chosen.id, currentRemaining - req.effortPoints);

        decisions.push({
            requestId: req.id,
            assignedAgentId: chosen.id,
            unassignedReason: null,
        });
    }

    return decisions;
}