import { cookies } from "next/headers";

export const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8081";

export async function getTokenFromCookie(): Promise<string | null> {
    const cookieStore = await cookies();
    return cookieStore.get("teamdocs_token")?.value ?? null;
}