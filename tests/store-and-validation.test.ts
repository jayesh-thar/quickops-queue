import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
    createRequest,
    listAgentsWithLoad,
    listRequests,
    runAssignment,
} from "@/lib/store";
import { createRequestSchema } from "@/lib/validation";

function makeTempStorePath(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quickops-test-"));
    return path.join(dir, "store.json");
}

describe("createRequestSchema", () => {
    it("accepts valid input and trims title", () => {
        const parsed = createRequestSchema.safeParse({
            title: "  Fix webhook retry  ",
            priority: 1,
            skill: "api",
            effortPoints: 3,
        });
        expect(parsed.success).toBe(true);
        if (parsed.success) {
            expect(parsed.data.title).toBe("Fix webhook retry");
        }
    });

    it("rejects invalid title, priority, skill, and effortPoints", () => {
        expect(createRequestSchema.safeParse({ title: "ab", priority: 1, skill: "api", effortPoints: 2 }).success).toBe(false);
        expect(createRequestSchema.safeParse({ title: "a".repeat(121), priority: 1, skill: "api", effortPoints: 2 }).success).toBe(false);
        expect(createRequestSchema.safeParse({ title: "Valid title", priority: 4, skill: "api", effortPoints: 2 }).success).toBe(false);
        expect(createRequestSchema.safeParse({ title: "Valid title", priority: 2, skill: "mobile", effortPoints: 2 }).success).toBe(false);
        expect(createRequestSchema.safeParse({ title: "Valid title", priority: 2, skill: "ui", effortPoints: 6 }).success).toBe(false);
        expect(createRequestSchema.safeParse({ title: "Valid title", priority: 2, skill: "ui", effortPoints: 0 }).success).toBe(false);
    });
});

describe("Local JSON store persistence and idempotent assignment", () => {
    it("seeds on first run, persists to disk, and keeps reruns idempotent", () => {
        const storePath = makeTempStorePath();

        expect(listAgentsWithLoad(storePath)).toHaveLength(3);
        expect(listRequests(storePath)).toHaveLength(9);

        const created = createRequest(
            { title: "Investigate slow query", priority: 1, skill: "data", effortPoints: 1 },
            storePath
        );
        expect(created.id).toBe("R110");
        expect(Date.parse(created.createdAt)).not.toBeNaN();

        const firstRun = runAssignment(storePath);
        expect(firstRun.assignedCount).toBe(7);
        expect(firstRun.unassignedIds).toEqual(["R105", "R106", "R108"]);

        const snapshot = listRequests(storePath);

        // Re-read from disk (simulates server restart)
        expect(listRequests(storePath)).toEqual(snapshot);

        // Second run produces no changes
        const secondRun = runAssignment(storePath);
        expect(secondRun.assignedCount).toBe(0);
        expect(secondRun.assignedIds).toEqual([]);
        expect(secondRun.unassignedIds).toEqual(["R105", "R106", "R108"]);
        expect(listRequests(storePath)).toEqual(snapshot);

        fs.rmSync(path.dirname(storePath), { recursive: true, force: true });
    });
});