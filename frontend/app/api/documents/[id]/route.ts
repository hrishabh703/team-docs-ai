import { NextResponse } from "next/server";
import { BACKEND_URL, getTokenFromCookie } from "@/lib/backend";

export async function DELETE(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const token = await getTokenFromCookie();
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const res = await fetch(`${BACKEND_URL}/api/documents/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
        return NextResponse.json({ error: "Delete failed" }, { status: res.status });
    }
    return NextResponse.json(await res.json());
}