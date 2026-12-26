import { NextResponse } from "next/server";
import { listAgentsWithLoad, listRequests, runAssignment } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST() {
    try {
        const summary = runAssignment();
        const agents = listAgentsWithLoad();
        const requests = listRequests();

        return NextResponse.json({
            summary,
            agents,
            requests,
        });
    } catch (err) {
        console.error("Failed to run assignment:", err);
        return NextResponse.json(
            { error: "Could not run assignment." },
            { status: 500 }
        );
    }
}