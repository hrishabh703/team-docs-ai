import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
    const token = request.cookies.get("teamdocs_token")?.value;
    const role = request.cookies.get("teamdocs_role")?.value;
    const { pathname } = request.nextUrl;

    // Not logged in? Send to /login
    if (!token && (pathname.startsWith("/chat") || pathname.startsWith("/admin"))) {
        return NextResponse.redirect(new URL("/login", request.url));
    }

    // Logged-in MEMBER trying to open /admin? Send to /chat
    if (pathname.startsWith("/admin") && role !== "ADMIN") {
        return NextResponse.redirect(new URL("/chat", request.url));
    }

    // Already logged in and visiting /login? Send to /chat
    if (token && pathname === "/login") {
        return NextResponse.redirect(new URL("/chat", request.url));
    }

    return NextResponse.next();
}

export const config = {
    matcher: ["/chat/:path*", "/admin/:path*", "/login"],
};