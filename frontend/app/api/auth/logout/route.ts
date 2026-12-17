import { NextResponse } from "next/server";

export async function POST() {
    const response = NextResponse.json({ ok: true });
    response.cookies.delete("teamdocs_token");
    response.cookies.delete("teamdocs_role");
    return response;
}