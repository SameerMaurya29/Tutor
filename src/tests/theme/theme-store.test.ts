// @vitest-environment jsdom
import { describe, expect, it, beforeEach, vi } from "vitest";
import {
  applyThemePreference,
  getStoredThemePreference,
  resolveEffectiveTheme,
} from "@/lib/theme/theme-store";

const STORAGE_KEY = "flora:v1:theme";

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  vi.restoreAllMocks();
});

describe("theme-store", () => {
  describe("getStoredThemePreference", () => {
    it("defaults to system when nothing is stored", () => {
      expect(getStoredThemePreference()).toBe("system");
    });

    it("returns stored light/dark/system values", () => {
      window.localStorage.setItem(STORAGE_KEY, "dark");
      expect(getStoredThemePreference()).toBe("dark");
      window.localStorage.setItem(STORAGE_KEY, "light");
      expect(getStoredThemePreference()).toBe("light");
    });

    it("falls back to system for garbage values", () => {
      window.localStorage.setItem(STORAGE_KEY, "purple");
      expect(getStoredThemePreference()).toBe("system");
    });

    it("returns system when localStorage throws", () => {
      vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
        throw new Error("denied");
      });
      expect(getStoredThemePreference()).toBe("system");
    });
  });

  describe("resolveEffectiveTheme", () => {
    it("returns light/dark directly when explicitly chosen", () => {
      expect(resolveEffectiveTheme("light")).toBe("light");
      expect(resolveEffectiveTheme("dark")).toBe("dark");
    });

    it("falls back to light when matchMedia is unavailable", () => {
      vi.stubGlobal("matchMedia", undefined);
      expect(resolveEffectiveTheme("system")).toBe("light");
    });
  });

  describe("applyThemePreference", () => {
    it("sets the data-theme attribute on the document element", () => {
      applyThemePreference("dark");
      expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    });

    it("persists the preference to localStorage", () => {
      applyThemePreference("light");
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe("light");
    });

    it("dispatches a flora-theme-change event", () => {
      const listener = vi.fn();
      window.addEventListener("flora-theme-change", listener);
      applyThemePreference("dark");
      expect(listener).toHaveBeenCalled();
      window.removeEventListener("flora-theme-change", listener);
    });
  });
});
