import { NextResponse } from "next/server";

export async function POST(req: Request) {
    const body = await req.json();
    const backendUrl = process.env.BACKEND_URL || "http://localhost:8081";

    const res = await fetch(`${backendUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });

    const data = await res.json();
    if (!res.ok) {
        return NextResponse.json(data, { status: res.status });
    }

    const response = NextResponse.json({
        email: data.email,
        fullName: data.fullName,
        role: data.role,
    });

    // Save JWT & role in cookies so middleware.ts and pages can use them
    response.cookies.set("teamdocs_token", data.token, {
        httpOnly: true,
        path: "/",
        sameSite: "lax",
        maxAge: 60 * 60 * 24,
    });
    response.cookies.set("teamdocs_role", data.role, {
        path: "/",
        sameSite: "lax",
        maxAge: 60 * 60 * 24,
    });

    return response;
}