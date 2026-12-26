import { QueueBoard } from "@/components/QueueBoard";
import { listAgentsWithLoad, listRequests } from "@/lib/store";

export const dynamic = "force-dynamic";

export default function HomePage() {
    const initialAgents = listAgentsWithLoad();
    const initialRequests = listRequests();

    return (
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
            <QueueBoard
                initialAgents={initialAgents}
                initialRequests={initialRequests}
            />
        </main>
    );
}