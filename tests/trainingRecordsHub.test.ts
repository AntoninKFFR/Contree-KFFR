// @vitest-environment jsdom
import React, { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ readAccount: vi.fn(), onAuth: vi.fn(), client: vi.fn() }));
vi.mock("@/lib/trainingRecordsClient", () => ({ readAccountTrainingRecords: mocks.readAccount }));
vi.mock("@/lib/supabaseClient", () => ({ getSupabaseClient: mocks.client }));
vi.mock("@/components/training/progress", async (original) => {
  const actual = await original<typeof import("@/components/training/progress")>();
  return { ...actual, readTrainingProgress: () => {
    const progress = actual.emptyTrainingProgress();
    progress.axes["trick-value"].levels[1] = { bestScore: 8, completedSeries: 1 };
    return progress;
  } };
});

import { TrainingHubClient } from "@/components/training/TrainingHubClient";
import type { readAccountTrainingRecords } from "@/lib/trainingRecordsClient";

type AccountResult = Awaited<ReturnType<typeof readAccountTrainingRecords>>;
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => { resolve = complete; });
  return { promise, resolve };
}

function authCallback() {
  return mocks.onAuth.mock.calls[0][0] as (event: string, session: object | null) => void;
}

vi.stubGlobal("React", React);
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.client.mockReturnValue({ auth: { onAuthStateChange: mocks.onAuth, getSession: async () => ({ data: { session: null } }) } });
  mocks.onAuth.mockReturnValue({ data: { subscription: { unsubscribe: () => {} } } });
});

describe("training hub account records", () => {
  it("keeps the local score visible next to the account record and perfect time", async () => {
    mocks.readAccount.mockResolvedValue({ signedIn: true, failed: false, records: [
      { axisId: "trick-value", level: 1, bestScore: 10, bestDurationMs: 42_300 },
    ] });
    render(createElement(TrainingHubClient));
    fireEvent.click(screen.getByRole("button", { name: "Choisir Valeur d’un pli" }));
    await waitFor(() => expect(screen.getByText(/Record compte : 10 \/ 10/)).toBeTruthy());
    expect(screen.getByText("Record local · 8 / 10")).toBeTruthy();
    expect(screen.getByText(/42,3 s/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Commencer la série" }).getAttribute("href")).toBe("/training/puzzle/trick-value?level=1");
  });

  it("keeps anonymous puzzles accessible and shows no account record", async () => {
    mocks.readAccount.mockResolvedValue({ signedIn: false, failed: false, records: [] });
    render(createElement(TrainingHubClient));
    fireEvent.click(screen.getByRole("tab", { name: "Mes records" }));
    await waitFor(() => expect(screen.getByText(/Connecte-toi pour synchroniser/)).toBeTruthy());
    expect(screen.queryByText("Compte vérifié")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Exercices" }));
    fireEvent.click(screen.getByRole("button", { name: "Choisir Valeur d’un pli" }));
    expect(screen.getByRole("link", { name: "Commencer la série" })).toBeTruthy();
  });

  it("discards a pending account A read after sign-out", async () => {
    const pendingA = deferred<AccountResult>();
    mocks.readAccount.mockReturnValue(pendingA.promise);
    render(createElement(TrainingHubClient));
    expect(mocks.readAccount).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("tab", { name: "Mes records" }));

    await act(async () => { authCallback()("SIGNED_OUT", null); });
    expect(screen.getByText(/Connecte-toi pour synchroniser/)).toBeTruthy();

    await act(async () => { pendingA.resolve({ signedIn: true, failed: false, records: [
      { axisId: "trick-value", level: 1, bestScore: 10, bestDurationMs: 30_000 },
    ] }); });
    expect(screen.queryByRole("row", { name: /10 \/ 10.*Compte vérifié/ })).toBeNull();
    expect(screen.getByText(/Connecte-toi pour synchroniser/)).toBeTruthy();
  });

  it("keeps account B's records when the older account A read finishes last", async () => {
    const pendingA = deferred<AccountResult>();
    const pendingB = deferred<AccountResult>();
    mocks.readAccount.mockReturnValueOnce(pendingA.promise).mockReturnValueOnce(pendingB.promise);
    render(createElement(TrainingHubClient));
    expect(mocks.readAccount).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("tab", { name: "Mes records" }));

    await act(async () => { authCallback()("SIGNED_IN", { access_token: "account-b" }); });
    await waitFor(() => expect(mocks.readAccount).toHaveBeenCalledTimes(2));
    await act(async () => { pendingB.resolve({ signedIn: true, failed: false, records: [
      { axisId: "trick-value", level: 1, bestScore: 7, bestDurationMs: null },
    ] }); });
    expect(screen.getByRole("row", { name: /7 \/ 10.*Compte vérifié/ })).toBeTruthy();

    await act(async () => { pendingA.resolve({ signedIn: true, failed: false, records: [
      { axisId: "trick-value", level: 1, bestScore: 10, bestDurationMs: 30_000 },
    ] }); });
    expect(screen.getByRole("row", { name: /7 \/ 10.*Compte vérifié/ })).toBeTruthy();
    expect(screen.queryByRole("row", { name: /10 \/ 10.*Compte vérifié/ })).toBeNull();
  });
});
