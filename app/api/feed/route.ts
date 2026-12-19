import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getMatchedFeedForUser } from "@/lib/queries";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!user.profile) {
    return NextResponse.json(
      { error: "Profil demografi belum dilengkapi.", onboardingRequired: true },
      { status: 428 }
    );
  }

  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || 1));
  const limit = Math.min(50, Math.max(1, Number(request.nextUrl.searchParams.get("limit") || 10)));

  const allMatched = getMatchedFeedForUser({
    userId: user.id,
    trustScore: user.trustScore,
    profile: user.profile,
  });

  const start = (page - 1) * limit;
  const items = allMatched.slice(start, start + limit);

  return NextResponse.json({
    items,
    total: allMatched.length,
    page,
    limit,
  });
}
