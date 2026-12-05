import type {
  AttachmentKind,
  ChatAttachmentDraft,
} from "@/components/chat/types";

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const MAX_TEXT_CHARS = 12000;
const MAX_IMAGE_DATA_URL_BYTES = 1_800_000;

const ALLOWED_EXTENSIONS = new Set([
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "txt",
  "docx",
  "cpp",
  "java",
  "py",
]);

export function classifyAttachmentExtension(
  ext: string
): AttachmentKind | null {
  if (ext === "pdf") return "pdf";
  if (ext === "png" || ext === "jpg" || ext === "jpeg" || ext === "webp")
    return "image";
  if (ext === "txt") return "txt";
  if (ext === "docx") return "docx";
  if (ext === "cpp" || ext === "java" || ext === "py") return "code";
  return null;
}

export function validateAttachmentFile(file: File): {
  valid: boolean;
  extension: string;
  kind: AttachmentKind | null;
  error?: string;
} {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const kind = classifyAttachmentExtension(extension);

  if (!ALLOWED_EXTENSIONS.has(extension) || !kind) {
    return {
      valid: false,
      extension,
      kind: null,
      error: `Unsupported file "${file.name}". Allowed: PDF, PNG, JPG, WebP, TXT, DOCX, CPP, Java, PY.`,
    };
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    return {
      valid: false,
      extension,
      kind,
      error: `"${file.name}" exceeds the 5 MB attachment limit.`,
    };
  }

  return { valid: true, extension, kind };
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read image bytes"));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.readAsDataURL(file);
  });
}

async function extractPdfText(file: File): Promise<{ text: string; pages: number }> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;

  const pageLimit = Math.min(pdf.numPages, 25);
  const chunks: string[] = [];

  for (let pageNum = 1; pageNum <= pageLimit; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (pageText) {
      chunks.push(`[Page ${pageNum}] ${pageText}`);
    }
    if (chunks.join("\n").length >= MAX_TEXT_CHARS) break;
  }

  return {
    text: chunks.join("\n").slice(0, MAX_TEXT_CHARS),
    pages: pdf.numPages,
  };
}

async function extractDocxText(file: File): Promise<string> {
  const mammoth = await import("mammoth");
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value.trim().slice(0, MAX_TEXT_CHARS);
}

export async function parseAttachmentFile(
  file: File,
  id: string,
  extension: string,
  kind: AttachmentKind
): Promise<ChatAttachmentDraft> {
  const base: Omit<ChatAttachmentDraft, "status" | "statusLabel"> = {
    id,
    name: file.name,
    mimeType: file.type || "application/octet-stream",
    extension,
    sizeBytes: file.size,
    kind,
  };

  if (kind === "image") {
    const previewUrl = URL.createObjectURL(file);
    try {
      const dataUrl = await readAsDataUrl(file);
      const withinVisionCap = dataUrl.length <= MAX_IMAGE_DATA_URL_BYTES;
      return {
        ...base,
        status: "ready",
        statusLabel: withinVisionCap
          ? "Image ready for vision"
          : "Preview ready (too large for API vision)",
        previewUrl,
        imageDataUrl: withinVisionCap ? dataUrl : undefined,
      };
    } catch {
      return {
        ...base,
        status: "ready",
        statusLabel: "Preview ready",
        previewUrl,
      };
    }
  }

  if (kind === "txt" || kind === "code") {
    try {
      const raw = await file.text();
      const cleaned = raw.trim().slice(0, MAX_TEXT_CHARS);
      return {
        ...base,
        status: "ready",
        statusLabel: cleaned ? "Text extracted" : "Empty text file",
        textPreview: cleaned || undefined,
      };
    } catch {
      return {
        ...base,
        status: "error",
        statusLabel: "Read failed",
        errorMessage: "Could not read file text locally.",
      };
    }
  }

  if (kind === "pdf") {
    try {
      const { text, pages } = await extractPdfText(file);
      if (!text) {
        return {
          ...base,
          status: "error",
          statusLabel: "No selectable text",
          errorMessage:
            "This PDF has no selectable text (it may be scanned images).",
        };
      }
      return {
        ...base,
        status: "ready",
        statusLabel: `Extracted (${pages}p)`,
        textPreview: text,
      };
    } catch {
      return {
        ...base,
        status: "error",
        statusLabel: "PDF parse failed",
        errorMessage: "Unable to extract text from this PDF.",
      };
    }
  }

  // docx
  try {
    const text = await extractDocxText(file);
    if (!text) {
      return {
        ...base,
        status: "error",
        statusLabel: "Empty DOCX",
        errorMessage: "No readable text found inside this DOCX file.",
      };
    }
    return {
      ...base,
      status: "ready",
      statusLabel: "DOCX extracted",
      textPreview: text,
    };
  } catch {
    return {
      ...base,
      status: "error",
      statusLabel: "DOCX parse failed",
      errorMessage: "Unable to parse this DOCX document.",
    };
  }
}
