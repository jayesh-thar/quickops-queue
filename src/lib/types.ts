export const SKILLS = ["api", "ui", "data", "security"] as const;
export type Skill = (typeof SKILLS)[number];

export type Priority = 1 | 2 | 3;

export type UnassignedReason = "no_matching_skill" | "no_capacity";

export interface Agent {
    id: string;
    name: string;
    skills: Skill[];
    capacityPoints: number;
}

export interface AgentWithLoad extends Agent {
    usedPoints: number;
    remainingPoints: number;
}

export interface QueueRequest {
    id: string;
    title: string;
    priority: Priority;
    skill: Skill;
    effortPoints: number;
    createdAt: string;
    assignedAgentId: string | null;
    unassignedReason: UnassignedReason | null;
}

export interface StoreData {
    agents: Agent[];
    requests: QueueRequest[];
}

export interface CreateRequestInput {
    title: string;
    priority: Priority;
    skill: Skill;
    effortPoints: number;
}

export interface AssignmentDecision {
    requestId: string;
    assignedAgentId: string | null;
    unassignedReason: UnassignedReason | null;
}

export interface AssignmentSummary {
    assignedCount: number;
    assignedIds: string[];
    unassignedIds: string[];
    unassigned: Array<{
        id: string;
        title: string;
        reason: UnassignedReason;
    }>;
}