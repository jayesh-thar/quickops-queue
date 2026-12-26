import { NextRequest, NextResponse } from "next/server";
import { createRequest, listRequests } from "@/lib/store";
import { createRequestSchema, formatZodErrors } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = request.nextUrl;
        const priorityParam = searchParams.get("priority");
        const statusParam = searchParams.get("status");

        let items = listRequests();

        if (priorityParam && priorityParam !== "all") {
            const priority = Number(priorityParam);
            if (priority !== 1 && priority !== 2 && priority !== 3) {
                return NextResponse.json(
                    { error: "Invalid priority filter. Use 1, 2, or 3." },
                    { status: 400 }
                );
            }
            items = items.filter((item) => item.priority === priority);
        }

        if (statusParam && statusParam !== "all") {
            if (statusParam === "assigned") {
                items = items.filter((item) => item.assignedAgentId !== null);
            } else if (statusParam === "unassigned") {
                items = items.filter((item) => item.assignedAgentId === null);
            } else {
                return NextResponse.json(
                    { error: "Invalid status filter. Use assigned or unassigned." },
                    { status: 400 }
                );
            }
        }

        return NextResponse.json({ requests: items });
    } catch (err) {
        console.error("Failed to list requests:", err);
        return NextResponse.json(
            { error: "Could not load requests." },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { error: "Request body must be valid JSON." },
            { status: 400 }
        );
    }

    const parsed = createRequestSchema.safeParse(body);
    if (!parsed.success) {
        return NextResponse.json(
            {
                error: "Validation failed.",
                details: formatZodErrors(parsed.error),
            },
            { status: 400 }
        );
    }

    try {
        const created = createRequest({
            title: parsed.data.title,
            priority: parsed.data.priority as 1 | 2 | 3,
            skill: parsed.data.skill,
            effortPoints: parsed.data.effortPoints,
        });
        return NextResponse.json({ request: created }, { status: 201 });
    } catch (err) {
        console.error("Failed to create request:", err);
        return NextResponse.json(
            { error: "Could not create request." },
            { status: 500 }
        );
    }
}