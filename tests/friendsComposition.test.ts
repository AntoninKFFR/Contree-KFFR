// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { FriendsView } from "@/components/friends/FriendsView";
import type { SocialSnapshot } from "@/lib/socialApi";

vi.stubGlobal("React", React);
afterEach(cleanup);

const snapshot: SocialSnapshot = {
  friends: [{ userId: "alice", username: "Alice", createdAt: "now", level: 1 }],
  received: [{ id: "r1", userId: "bob", username: "Bob", createdAt: "now" }],
  sent: [{ id: "r2", userId: "carol", username: "Carol", createdAt: "now" }],
  counts: { friends: 1, received: 1, sent: 1 },
};

it("keeps social content on the wide canvas in exclusive tabs with simple rows with working actions", () => {
  const onRemove = vi.fn();
  const onAccept = vi.fn();
  const onDecline = vi.fn();
  const onCancel = vi.fn();
  const onSend = vi.fn();
  const onQueryChange = vi.fn();
  const view = render(React.createElement(FriendsView, { state: "ready", snapshot, query: "Dave", searchResults: [{ userId: "dave", username: "Dave" }],
    searchState: "ready", onRemove, onAccept, onDecline, onCancel, onSend, onQueryChange }));
  expect(view.container.querySelector(".club-social-page")).not.toBeNull();
  expect(view.container.querySelectorAll(".club-social-row")).toHaveLength(2);
  expect(view.container.querySelectorAll(".friend-presence-row")).toHaveLength(1);
  expect(view.container.querySelector(".coinche-app-card")).toBeNull();
  expect(screen.queryByRole("menuitem")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Plus d’actions pour Alice" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Retirer de mes amis" }));
  fireEvent.click(screen.getByRole("tab", { name: /^Demandes/ }));
  expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
  expect(view.container.querySelectorAll(".club-social-row")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Accepter" }));
  fireEvent.click(screen.getByRole("button", { name: "Refuser" }));
  fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
  fireEvent.click(screen.getByRole("tab", { name: /^Mes amis/ }));
  fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Pseudo" }), { target: { value: "David" } });
  expect(onRemove).toHaveBeenCalledWith("alice", "Alice");
  expect(onAccept).toHaveBeenCalledWith("r1");
  expect(onDecline).toHaveBeenCalledWith("r1");
  expect(onCancel).toHaveBeenCalledWith("r2");
  expect(onSend).toHaveBeenCalledWith("dave");
  expect(onQueryChange).toHaveBeenCalledWith("David");
});

it("shows empty states only in the selected tab", () => {
  const view = render(React.createElement(FriendsView, { state: "ready", snapshot: { friends: [], received: [], sent: [], counts: { friends: 0, received: 0, sent: 0 } },
    gameInvitations: { invitations: [], counts: { receivedPending: 0, sentPending: 0 } }, currentUserId: "viewer", query: "", searchResults: [], searchState: "idle" }));
  expect(screen.getByRole("textbox", { name: "Pseudo" })).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", {name:"Demandes 0"}));
  expect(screen.getByText("Aucune demande reçue.")).toBeTruthy();
  expect(screen.getByText("Aucune demande en attente.")).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", {name:"Invitations 0"}));
  expect(screen.getByText("Aucune invitation reçue.")).toBeTruthy();
  expect(screen.getByText("Aucune invitation envoyée.")).toBeTruthy();
  expect(screen.getByRole("link", {name:"Créer une table"}).getAttribute("href")).toBe("/multiplayer");
  expect(view.container.querySelector(".coinche-app-card")).toBeNull();
});
