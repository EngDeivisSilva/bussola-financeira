import { QueryClient } from "@tanstack/react-query";
import { AuthSessionMissingError } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { supabase } from "@/integrations/supabase/client";
import { signOutAndReset } from "@/lib/auth";
import { Route } from "@/routes/_authenticated/route";

describe("Protected financial access", () => {
  it("rejects a visitor at the shared financial gate", async () => {
    const getUser = vi.spyOn(supabase.auth, "getUser").mockResolvedValue({ data: { user: null }, error: new AuthSessionMissingError() });
    const guard = Route.options.beforeLoad;
    if (!guard) throw new Error("Missing financial access guard");
    // The managed gate only reads location; all other router context is irrelevant here.
    await expect(guard({ location: { href: "/chat" } } as Parameters<typeof guard>[0])).rejects.toMatchObject({ options: { to: "/auth" } });
    getUser.mockRestore();
  });

  it("clears protected cache, ends the session, and replaces history with access", async () => {
    const client = new QueryClient();
    client.setQueryData(["bussola", "conversations"], [{ id: "private-conversation" }]);
    const order: string[] = [];
    const signOut = vi.spyOn(supabase.auth, "signOut").mockImplementation(async () => {
      expect(client.getQueryData(["bussola", "conversations"])).toBeUndefined();
      order.push("signed-out");
      return { error: null };
    });
    const navigate = vi.fn(async () => { order.push("access"); });
    await signOutAndReset(client, navigate);
    expect(order).toEqual(["signed-out", "access"]);
    expect(navigate).toHaveBeenCalledWith({ to: "/auth", replace: true });
    signOut.mockRestore();
  });
});