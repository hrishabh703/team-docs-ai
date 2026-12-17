import { cookies } from "next/headers";

export async function POST(req: Request) {
    const cookieStore = await cookies();
    const token = cookieStore.get("teamdocs_token")?.value;

    if (!token) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const body = await req.json();
    const backendUrl = process.env.BACKEND_URL || "http://localhost:8081";

    const upstream = await fetch(`${backendUrl}/api/chat/stream`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
    });

    if (!upstream.ok || !upstream.body) {
        return new Response(JSON.stringify({ error: "Backend chat failed" }), {
            status: upstream.status,
        });
    }

    // Pipe Spring Boot's SSE stream directly to the browser
    return new Response(upstream.body, {
        headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            Connection: "keep-alive",
        },
    });
}