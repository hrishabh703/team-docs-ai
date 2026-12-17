import Link from "next/link";

export default function NotFound() {
    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <h1 className="text-4xl font-bold text-emerald-400">404</h1>
            <p className="text-slate-300">We couldn&apos;t find that page or document.</p>
            <Link
                href="/chat"
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold"
            >
                Go to Chat
            </Link>
        </div>
    );
}