import { NextResponse } from "next/server";
import { BACKEND_URL, getTokenFromCookie } from "@/lib/backend";

export async function GET() {
    const token = await getTokenFromCookie();
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const res = await fetch(`${BACKEND_URL}/api/documents`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
}

export async function POST(req: Request) {
    const token = await getTokenFromCookie();
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const formData = await req.formData();
    const res = await fetch(`${BACKEND_URL}/api/documents/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
}