import { parseGameInvitationsSnapshot, parseGameInvitationResolution, parseGameInvitationMutationResult, parseInvitableFriends } from "./socialInvitationContracts";
export * from "./socialInvitationContracts";
import { parseFriendProfile } from "@/lib/friendProfile";

import { parseSocialSnapshot, parseSocialSearchResults, parseSocialMutationResult, parseFriendPresence, SocialApiError, type AccessTokenSource } from "./socialContracts";
export * from "./socialContracts";
type ErrorResponse = { data?: unknown; error?: string; code?: string };
async function request<T>(
  url: string,
  token: AccessTokenSource,
  parse: (value: unknown) => T,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token.access_token}`,
      ...init?.headers,
    },
  });
  let body: ErrorResponse = {};
  try {
    body = await response.json() as ErrorResponse;
  } catch {
    // Preserve the HTTP status when a proxy returns a non-JSON response.
  }
  if (!response.ok || body.data === undefined) {
    throw new SocialApiError(
      body.error ?? "Action sociale impossible.",
      response.status,
      body.code ?? "unknown_error",
    );
  }
  try {
    return parse(body.data);
  } catch {
    throw new SocialApiError("Réponse sociale invalide.", 502, "invalid_response");
  }
}

export function fetchSocialSnapshot(token: AccessTokenSource) {
  return request("/api/social", token, parseSocialSnapshot);
}

export function fetchFriendPresence(token: AccessTokenSource): Promise<Set<string>> {
  return request("/api/social/presence", token, parseFriendPresence);
}

export function touchSocialPresence(token: AccessTokenSource): Promise<boolean> {
  return request("/api/social/presence", token, (value) => {
    if (value !== true) throw new Error("Invalid heartbeat response");
    return true;
  }, { method: "POST" });
}

export function searchSocialPlayers(query: string, token: AccessTokenSource) {
  return request(`/api/social/search?q=${encodeURIComponent(query)}`, token, parseSocialSearchResults);
}

export function sendFriendRequest(recipientId: string, token: AccessTokenSource) {
  return request("/api/social/friend-requests", token, parseSocialMutationResult, {
    method: "POST",
    body: JSON.stringify({ recipientId }),
  });
}

function friendRequestAction(id: string, action: "accept" | "decline" | "cancel", token: AccessTokenSource) {
  return request(`/api/social/friend-requests/${encodeURIComponent(id)}/${action}`, token, parseSocialMutationResult, { method: "POST" });
}

export function acceptFriendRequest(id: string, token: AccessTokenSource) {
  return friendRequestAction(id, "accept", token);
}

export function declineFriendRequest(id: string, token: AccessTokenSource) {
  return friendRequestAction(id, "decline", token);
}

export function cancelFriendRequest(id: string, token: AccessTokenSource) {
  return friendRequestAction(id, "cancel", token);
}

export function removeFriend(userId: string, token: AccessTokenSource) {
  return request(`/api/social/friends/${encodeURIComponent(userId)}`, token, parseSocialMutationResult, { method: "DELETE" });
}

export function fetchGameInvitations(token: AccessTokenSource) {
  return request("/api/social/invitations", token, parseGameInvitationsSnapshot);
}

export function listInvitableFriends(roomId: string, token: AccessTokenSource) {
  return request(`/api/social/rooms/${encodeURIComponent(roomId)}/invitable-friends`, token, parseInvitableFriends);
}

export function sendGameInvitation(roomId: string, inviteeId: string, token: AccessTokenSource) {
  return request(`/api/social/rooms/${encodeURIComponent(roomId)}/invitations`, token, parseGameInvitationMutationResult, {
    method: "POST",
    body: JSON.stringify({ inviteeId }),
  });
}

function gameInvitationAction(
  id: string,
  action: "accept" | "decline" | "cancel",
  token: AccessTokenSource,
) {
  return request(`/api/social/invitations/${encodeURIComponent(id)}/${action}`, token, parseGameInvitationMutationResult, { method: "POST" });
}

export function resolveGameInvitation(id: string, token: AccessTokenSource) {
  return request(`/api/social/invitations/${encodeURIComponent(id)}/resolve`, token, parseGameInvitationResolution, { method: "POST" });
}

export function acceptGameInvitation(id: string, token: AccessTokenSource) {
  return gameInvitationAction(id, "accept", token);
}

export function declineGameInvitation(id: string, token: AccessTokenSource) {
  return gameInvitationAction(id, "decline", token);
}

export function cancelGameInvitation(id: string, token: AccessTokenSource) {
  return gameInvitationAction(id, "cancel", token);
}

export function gameInvitationRoomPath(roomId: string, invitationId: string): string {
  return `/multiplayer/${encodeURIComponent(roomId)}?invitation=${encodeURIComponent(invitationId)}`;
}

export function socialErrorMessage(error: unknown): string {
  if (error instanceof SocialApiError) {
    if (error.status === 429) return "Trop de tentatives. Réessaie un peu plus tard.";
    if (error.status === 409) return "La situation vient de changer. L’état actuel a été rechargé.";
    if (error.status === 401) return "Ta session a expiré. Reconnecte-toi.";
    if (error.status === 403 && error.code === "username_required") return "Choisis d’abord ton pseudo.";
    return error.message;
  }
  return "Erreur réseau. Réessaie.";
}

export function fetchFriendProfile(userId: string, token: AccessTokenSource) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    throw new SocialApiError("Ce profil n’est pas disponible.", 400, "invalid_id");
  }
  return request(`/api/social/friends/${userId.toLowerCase()}/profile`, token, (value) => {
    const profile = parseFriendProfile(value);
    if (profile.userId !== userId.toLowerCase()) throw new Error("Unexpected friend identity");
    return profile;
  });
}
