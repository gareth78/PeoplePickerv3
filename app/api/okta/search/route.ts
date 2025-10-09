import { NextResponse } from "next/server";

const OKTA_DOMAIN = process.env.OKTA_DOMAIN;
const OKTA_API_TOKEN = process.env.OKTA_API_TOKEN;
const limitFromEnv = Number(process.env.OKTA_USER_SEARCH_LIMIT ?? "");
const DEFAULT_LIMIT = Number.isFinite(limitFromEnv) && limitFromEnv > 0 ? limitFromEnv : 10;

interface OktaUserProfile {
  firstName?: string;
  lastName?: string;
  displayName?: string;
  email?: string;
  login?: string;
  picture?: string;
}

interface OktaUser {
  id: string;
  profile: OktaUserProfile;
}

export const runtime = "nodejs";

function deriveDisplayName(profile: OktaUserProfile): string {
  const { displayName, firstName, lastName, email, login } = profile;
  if (displayName && displayName.trim()) {
    return displayName.trim();
  }

  const nameParts = [firstName, lastName].filter(Boolean).map((part) => part!.trim());
  if (nameParts.length) {
    return nameParts.join(" ");
  }

  if (email && email.trim()) {
    return email.trim();
  }

  return login ?? "Unknown user";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const name = searchParams.get("name")?.trim();

  if (!name) {
    return NextResponse.json(
      { error: "A non-empty `name` query parameter is required." },
      { status: 400 },
    );
  }

  if (!OKTA_DOMAIN || !OKTA_API_TOKEN) {
    console.error("Missing Okta configuration. Check environment variables.");
    return NextResponse.json(
      { error: "Okta integration is not configured." },
      { status: 500 },
    );
  }

  const oktaUrl = new URL(`https://${OKTA_DOMAIN}/api/v1/users`);
  oktaUrl.searchParams.set("q", name);
  oktaUrl.searchParams.set("limit", String(DEFAULT_LIMIT));

  try {
    const response = await fetch(oktaUrl, {
      headers: {
        Authorization: `SSWS ${OKTA_API_TOKEN}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error("Okta API error", response.status, errorBody);
      return NextResponse.json(
        { error: "Failed to retrieve users from Okta." },
        { status: response.status },
      );
    }

    const users = (await response.json()) as OktaUser[];

    return NextResponse.json({
      users: users.map((user) => ({
        id: user.id,
        name: deriveDisplayName(user.profile),
        email: user.profile.email ?? "",
        avatar: user.profile.picture ?? null,
      })),
    });
  } catch (error) {
    console.error("Error calling Okta API", error);
    return NextResponse.json(
      { error: "Unexpected error while searching Okta." },
      { status: 502 },
    );
  }
}

// TODO: Consider supporting pagination and richer search filters when the UI evolves.
