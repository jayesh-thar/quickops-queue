import fs from "node:fs";
import path from "node:path";
import { compareRequests, computeAssignments } from "./assign";
import type {
    Agent,
    AgentWithLoad,
    AssignmentSummary,
    CreateRequestInput,
    Priority,
    QueueRequest,
    Skill,
    StoreData,
    UnassignedReason,
} from "./types";

interface SeedFile {
    agents: Agent[];
    requests: Array<{
        id: string;
        title: string;
        priority: Priority;
        createdAt: string;
        skill: Skill;
        effortPoints: number;
    }>;
}

const DEFAULT_STORE_PATH = path.join(process.cwd(), "data", "store.json");
const DEFAULT_SEED_PATH = path.join(process.cwd(), "data", "seed.json");

function getStorePath(storePath?: string): string {
    return storePath || process.env.QUICKOPS_STORE_PATH || DEFAULT_STORE_PATH;
}

function writeStoreAtomic(targetPath: string, data: StoreData): void {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tempPath, targetPath);
}

function buildInitialStore(seedPath: string): StoreData {
    const raw = fs.readFileSync(seedPath, "utf8");
    const seed = JSON.parse(raw) as SeedFile;

    return {
        agents: seed.agents,
        requests: seed.requests.map((req) => ({
            ...req,
            assignedAgentId: null,
            unassignedReason: null,
        })),
    };
}

export function readStore(
    storePath?: string,
    seedPath: string = DEFAULT_SEED_PATH
): StoreData {
    const targetPath = getStorePath(storePath);

    if (!fs.existsSync(/*turbopackIgnore: true*/ targetPath)) {
        const initial = buildInitialStore(seedPath);
        writeStoreAtomic(targetPath, initial);
        return initial;
    }

    const raw = fs.readFileSync(/*turbopackIgnore: true*/ targetPath, "utf8");
    return JSON.parse(raw) as StoreData;
}

export function listAgentsWithLoad(storePath?: string): AgentWithLoad[] {
    const { agents, requests } = readStore(storePath);

    const usedByAgent = new Map<string, number>();
    for (const req of requests) {
        if (req.assignedAgentId) {
            usedByAgent.set(
                req.assignedAgentId,
                (usedByAgent.get(req.assignedAgentId) ?? 0) + req.effortPoints
            );
        }
    }

    return [...agents]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((agent) => {
            const usedPoints = usedByAgent.get(agent.id) ?? 0;
            return {
                ...agent,
                usedPoints,
                remainingPoints: agent.capacityPoints - usedPoints,
            };
        });
}

export function listRequests(storePath?: string): QueueRequest[] {
    const { requests } = readStore(storePath);
    return [...requests].sort(compareRequests);
}

function generateNextRequestId(requests: QueueRequest[]): string {
    let maxNum = 100;
    for (const req of requests) {
        const match = /^R(\d+)$/.exec(req.id);
        if (match) {
            const value = Number.parseInt(match[1], 10);
            if (value > maxNum) {
                maxNum = value;
            }
        }
    }
    return `R${maxNum + 1}`;
}

export function createRequest(
    input: CreateRequestInput,
    storePath?: string
): QueueRequest {
    const targetPath = getStorePath(storePath);
    const store = readStore(targetPath);

    const newRequest: QueueRequest = {
        id: generateNextRequestId(store.requests),
        title: input.title,
        priority: input.priority,
        skill: input.skill,
        effortPoints: input.effortPoints,
        createdAt: new Date().toISOString(),
        assignedAgentId: null,
        unassignedReason: null,
    };

    store.requests.push(newRequest);
    writeStoreAtomic(targetPath, store);

    return newRequest;
}

export function runAssignment(storePath?: string): AssignmentSummary {
    const targetPath = getStorePath(storePath);
    const store = readStore(targetPath);
    const requestById = new Map(store.requests.map((r) => [r.id, r]));

    const decisions = computeAssignments(store.agents, store.requests);
    const decisionById = new Map(decisions.map((d) => [d.requestId, d]));

    const assignedIds: string[] = [];
    const unassigned: Array<{
        id: string;
        title: string;
        reason: UnassignedReason;
    }> = [];

    store.requests = store.requests.map((req) => {
        // Safety belt: never modify an already-assigned request.
        if (req.assignedAgentId !== null) {
            return req;
        }

        const decision = decisionById.get(req.id);
        if (!decision) {
            return req;
        }

        if (decision.assignedAgentId !== null) {
            assignedIds.push(req.id);
            return {
                ...req,
                assignedAgentId: decision.assignedAgentId,
                unassignedReason: null,
            };
        }

        if (decision.unassignedReason !== null) {
            const original = requestById.get(req.id);
            unassigned.push({
                id: req.id,
                title: original?.title ?? req.id,
                reason: decision.unassignedReason,
            });
        }

        return {
            ...req,
            unassignedReason: decision.unassignedReason,
        };
    });

    writeStoreAtomic(targetPath, store);

    return {
        assignedCount: assignedIds.length,
        assignedIds,
        unassignedIds: unassigned.map((u) => u.id),
        unassigned,
    };
}