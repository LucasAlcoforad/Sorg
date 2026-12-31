import { NextResponse } from "next/server";
import { getVerifiedSession, isDevBypassAllowed } from "@/lib/session";

export async function GET() {
  const devBypassEnabled = isDevBypassAllowed();
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ authenticated: false, devBypassEnabled }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, devBypassEnabled, session });
}
