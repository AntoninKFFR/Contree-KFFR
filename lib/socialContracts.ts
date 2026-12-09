// Shared social response contracts. No browser transport or privileged access.
export type AccessTokenSource = { access_token: string };

export type SocialFriend = {
  userId: string;
  username: string;
  createdAt: string;
  level: number;
};

export type SocialFriendRequest = Omit<SocialFriend, "level"> & { id: string };

export type SocialSnapshot = {
  friends: SocialFriend[];
  received: SocialFriendRequest[];
  sent: SocialFriendRequest[];
  counts: { friends: number; received: number; sent: number };
};

export type SocialSearchResult = { userId: string; username: string };



export type SocialMutationResult = {
  status: "pending" | "request_received" | "already_friends" | "accepted" | "declined" | "cancelled" | "removed";
  id?: string;
};

export class SocialApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "SocialApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(record: Record<string, unknown>, camel: string, snake = camel): string {
  const value = record[camel] ?? record[snake];
  if (typeof value !== "string" || value.length === 0) throw new Error(`Invalid social field: ${camel}`);
  return value;
}

function requiredCount(record: Record<string, unknown>, key: string, snake = key): number {
  const value = record[key] ?? record[snake];
  if (!Number.isInteger(value) || (value as number) < 0) throw new Error(`Invalid social count: ${key}`);
  return value as number;
}

function parseFriendIdentity(value: unknown): Omit<SocialFriend, "level"> {
  if (!isRecord(value)) throw new Error("Invalid social friend");
  return {
    userId: requiredString(value, "userId", "user_id"),
    username: requiredString(value, "username"),
    createdAt: requiredString(value, "createdAt", "created_at"),
  };
}

function parseFriend(value: unknown): SocialFriend {
  const identity = parseFriendIdentity(value);
  const level = (value as Record<string, unknown>).level;
  if (!Number.isSafeInteger(level) || (level as number) < 1) throw new Error("Invalid friend level");
  return { ...identity, level: level as number };
}

function parseFriendRequest(value: unknown): SocialFriendRequest {
  if (!isRecord(value)) throw new Error("Invalid social friend request");
  return { ...parseFriendIdentity(value), id: requiredString(value, "id") };
}

export function parseSocialSnapshot(value: unknown): SocialSnapshot {
  if (!isRecord(value) || !Array.isArray(value.friends) || !Array.isArray(value.received) || !Array.isArray(value.sent) || !isRecord(value.counts)) {
    throw new Error("Invalid social snapshot");
  }
  const snapshot = {
    friends: value.friends.map(parseFriend),
    received: value.received.map(parseFriendRequest),
    sent: value.sent.map(parseFriendRequest),
    counts: {
      friends: requiredCount(value.counts, "friends"),
      received: requiredCount(value.counts, "received"),
      sent: requiredCount(value.counts, "sent"),
    },
  };
  if (
    snapshot.counts.friends !== snapshot.friends.length ||
    snapshot.counts.received !== snapshot.received.length ||
    snapshot.counts.sent !== snapshot.sent.length
  ) {
    throw new Error("Inconsistent social snapshot counts");
  }
  return snapshot;
}

export function parseSocialSearchResults(value: unknown): SocialSearchResult[] {
  if (!Array.isArray(value) || value.length > 10) throw new Error("Invalid social search results");
  return value.map((entry) => {
    if (!isRecord(entry)) throw new Error("Invalid social search result");
    return {
      userId: requiredString(entry, "userId", "user_id"),
      username: requiredString(entry, "username"),
    };
  });
}

const MUTATION_STATUSES = new Set<SocialMutationResult["status"]>([
  "pending", "request_received", "already_friends", "accepted", "declined", "cancelled", "removed",
]);

export function parseSocialMutationResult(value: unknown): SocialMutationResult {
  if (!isRecord(value) || typeof value.status !== "string" || !MUTATION_STATUSES.has(value.status as SocialMutationResult["status"])) {
    throw new Error("Invalid social mutation result");
  }
  const id = value.id;
  if (id !== undefined && (typeof id !== "string" || id.length === 0)) throw new Error("Invalid social mutation id");
  return { status: value.status as SocialMutationResult["status"], ...(id ? { id } : {}) };
}

export function parseFriendPresence(value: unknown): Set<string> {
  if (!Array.isArray(value) || value.some((item) => !isRecord(item) || typeof item.user_id !== "string"
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.user_id))) {
    throw new Error("Invalid friend presence");
  }
  return new Set(value.map((item) => (item as { user_id: string }).user_id));
}

