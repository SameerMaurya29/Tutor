// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  classifyAttachmentExtension,
  MAX_ATTACHMENT_BYTES,
  validateAttachmentFile,
} from "@/lib/files/parser";

function fakeFile(name: string, size: number, type = ""): File {
  // File constructor is available in jsdom
  return new File(["x".repeat(Math.max(0, size))], name, { type });
}

describe("files/parser", () => {
  describe("classifyAttachmentExtension", () => {
    it("classifies supported extensions", () => {
      expect(classifyAttachmentExtension("pdf")).toBe("pdf");
      expect(classifyAttachmentExtension("png")).toBe("image");
      expect(classifyAttachmentExtension("jpg")).toBe("image");
      expect(classifyAttachmentExtension("jpeg")).toBe("image");
      expect(classifyAttachmentExtension("webp")).toBe("image");
      expect(classifyAttachmentExtension("txt")).toBe("txt");
      expect(classifyAttachmentExtension("docx")).toBe("docx");
      expect(classifyAttachmentExtension("cpp")).toBe("code");
      expect(classifyAttachmentExtension("java")).toBe("code");
      expect(classifyAttachmentExtension("py")).toBe("code");
    });

    it("returns null for unsupported extensions", () => {
      expect(classifyAttachmentExtension("exe")).toBeNull();
      expect(classifyAttachmentExtension("zip")).toBeNull();
      expect(classifyAttachmentExtension("")).toBeNull();
    });
  });

  describe("validateAttachmentFile", () => {
    it("accepts a supported file under the size limit", () => {
      const file = fakeFile("notes.pdf", 1024, "application/pdf");
      const result = validateAttachmentFile(file);
      expect(result.valid).toBe(true);
      expect(result.kind).toBe("pdf");
      expect(result.error).toBeUndefined();
    });

    it("rejects unsupported file types", () => {
      const file = fakeFile("virus.exe", 100, "application/x-msdownload");
      const result = validateAttachmentFile(file);
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/Unsupported/i);
    });

    it("rejects files exceeding the 5 MB limit", () => {
      const file = fakeFile("big.pdf", MAX_ATTACHMENT_BYTES + 1, "application/pdf");
      const result = validateAttachmentFile(file);
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/5 MB/);
    });

    it("accepts files exactly at the size limit", () => {
      const file = fakeFile("exact.pdf", MAX_ATTACHMENT_BYTES, "application/pdf");
      const result = validateAttachmentFile(file);
      expect(result.valid).toBe(true);
    });

    it("is case-insensitive on extension", () => {
      const file = fakeFile("photo.PNG", 100, "image/png");
      const result = validateAttachmentFile(file);
      expect(result.valid).toBe(true);
      expect(result.kind).toBe("image");
    });
  });
});
