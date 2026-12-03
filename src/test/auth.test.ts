import { describe, expect, it } from "vitest";
import { sanitizeRedirectPath, translateAuthError } from "@/lib/auth";

describe("Auth helpers", () => {
  it("keeps safe relative redirect paths and rejects external or loop URLs", () => {
    expect(sanitizeRedirectPath("/chat")).toBe("/chat");
    expect(sanitizeRedirectPath("/chat?tab=saldos")).toBe("/chat?tab=saldos");
    expect(sanitizeRedirectPath("https://evil.example.com")).toBe("/chat");
    expect(sanitizeRedirectPath("//evil.example.com")).toBe("/chat");
    expect(sanitizeRedirectPath("/auth")).toBe("/chat");
    expect(sanitizeRedirectPath(undefined)).toBe("/chat");
  });

  it("sends access-page redirects to the protected demonstration after login", () => {
    expect(sanitizeRedirectPath("/")).toBe("/chat");
    expect(sanitizeRedirectPath("/?redirect=/chat")).toBe("/chat");
    expect(sanitizeRedirectPath("/auth#confirmation")).toBe("/chat");
    expect(sanitizeRedirectPath("/connections")).toBe("/connections");
  });

  it("translates common Supabase auth errors to pt-BR", () => {
    expect(translateAuthError("Invalid login credentials")).toContain("Email ou senha incorretos");
    expect(translateAuthError("Email not confirmed")).toContain("ainda não foi confirmado");
    expect(translateAuthError("User already registered")).toContain("Já existe uma conta");
  });
});