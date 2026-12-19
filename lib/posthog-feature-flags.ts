import { unstable_cache } from "next/cache";
import { cache } from "react";

type FeatureFlagUser = {
  id: string;
  email: string;
  username: string;
};

const BEN_FLAG_KEY = "Ben";
const FEATURE_FLAG_TIMEOUT_MS = 2_000;

async function evaluateBenFeature(
  host: string,
  projectToken: string,
  id: string,
  email: string,
  username: string,
) {
  const response = await fetch(`${host.replace(/\/$/, "")}/flags/?v=2`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      token: projectToken,
      distinct_id: id,
      groups: {},
      person_properties: {
        email,
        username,
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(FEATURE_FLAG_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error("PostHog feature flag evaluation failed");
  }

  const data: unknown = await response.json();
  if (
    typeof data !== "object" ||
    data === null ||
    !("flags" in data) ||
    typeof data.flags !== "object" ||
    data.flags === null ||
    Array.isArray(data.flags)
  ) {
    throw new Error("Malformed PostHog feature flag response");
  }

  const flag: unknown = BEN_FLAG_KEY in data.flags ? data.flags[BEN_FLAG_KEY] : undefined;
  if (flag === undefined) {
    return false;
  }
  if (typeof flag === "boolean") {
    return flag;
  }
  if (
    typeof flag === "object" &&
    flag !== null &&
    "enabled" in flag &&
    typeof flag.enabled === "boolean"
  ) {
    return flag.enabled;
  }
  throw new Error("Malformed PostHog Ben feature flag");
}

const getCachedBenFeature = unstable_cache(
  evaluateBenFeature,
  ["logit-ben-capability-v1"],
  { revalidate: 86_400 },
);

const BEN_MEMORY_TTL_MS = 86_400 * 1000;
const memoryCache = new Map<string, { value: boolean; expiresAt: number }>();
const inflightRefresh = new Map<string, Promise<boolean>>();

function isInBenAllowlist(userId: string) {
  const allowlist = process.env.BEN_ENABLED_USER_IDS?.trim();
  if (!allowlist) return null;
  return Boolean(userId && allowlist.split(",").some((entry) => entry.trim() === userId));
}

export function clearBenFeatureCache() {
  memoryCache.clear();
  inflightRefresh.clear();
}

export const isBenFeatureEnabled = cache(async (user: FeatureFlagUser) => {
  // Zero-latency path when immutable account IDs are configured on the server.
  const allowlisted = isInBenAllowlist(user.id);
  if (allowlisted !== null) {
    return allowlisted;
  }

  const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!projectToken || !host) {
    return false;
  }

  const cacheKey = `${host}|${projectToken}|${user.id}|${user.email}|${user.username}`;
  const cached = memoryCache.get(cacheKey);
  if (cached) {
    if (Date.now() >= cached.expiresAt && !inflightRefresh.has(cacheKey)) {
      const refresh = getCachedBenFeature(host, projectToken, user.id, user.email, user.username)
        .then((value) => {
          memoryCache.set(cacheKey, { value, expiresAt: Date.now() + BEN_MEMORY_TTL_MS });
          return value;
        })
        .catch(() => cached.value)
        .finally(() => {
          inflightRefresh.delete(cacheKey);
        });
      inflightRefresh.set(cacheKey, refresh);
    }
    return cached.value;
  }

  try {
    const value = await getCachedBenFeature(
      host,
      projectToken,
      user.id,
      user.email,
      user.username,
    );
    memoryCache.set(cacheKey, { value, expiresAt: Date.now() + BEN_MEMORY_TTL_MS });
    return value;
  } catch {
    return false;
  }
});
