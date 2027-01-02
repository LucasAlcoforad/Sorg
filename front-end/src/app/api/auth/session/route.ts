import { NextResponse } from "next/server";
import { getVerifiedSession, isDevBypassAllowed, isSelfRegistrationAllowed } from "@/lib/session";

export async function GET() {
  const devBypassEnabled = isDevBypassAllowed();
  const selfRegistrationEnabled = isSelfRegistrationAllowed();
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json(
      { authenticated: false, devBypassEnabled, selfRegistrationEnabled },
      { status: 401 }
    );
  }
  return NextResponse.json({
    authenticated: true,
    devBypassEnabled,
    selfRegistrationEnabled,
    session,
  });
}
