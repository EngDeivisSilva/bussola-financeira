import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches /auth, /reset-password, and /chat routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/auth").at(-1)?.routeId).toBe("/auth");
    expect(router.matchRoutes("/reset-password").at(-1)?.routeId).toBe("/reset-password");
    expect(router.matchRoutes("/chat").at(-1)?.routeId).toBe("/_authenticated/chat");
  });

  it("places both financial surfaces under the authenticated layout and keeps access public", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/").some((match) => match.routeId === "/_authenticated")).toBe(false);
    expect(router.matchRoutes("/chat").some((match) => match.routeId === "/_authenticated")).toBe(true);
    expect(router.matchRoutes("/connections").some((match) => match.routeId === "/_authenticated")).toBe(true);
    expect(router.matchRoutes("/connections").at(-1)?.routeId).toBe("/_authenticated/connections");
  });
});
