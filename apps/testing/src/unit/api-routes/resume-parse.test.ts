import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockFormParse = vi.fn();
const mockPdfParse = vi.fn();
const mockExtractRawText = vi.fn();

vi.mock("formidable", () => ({
  default: () => ({ parse: (...args: unknown[]) => mockFormParse(...args) }),
}));

vi.mock("pdf-parse", () => ({
  default: (...args: unknown[]) => mockPdfParse(...args),
}));

vi.mock("mammoth", () => ({
  default: {
    extractRawText: (...args: unknown[]) => mockExtractRawText(...args),
  },
}));

import handler from "../../../../platform/src/pages/api/resume/parse";

let tempFile: string;

const uploadFile = (mimetype: string) => {
  mockFormParse.mockResolvedValue([
    {},
    { resume: [{ filepath: tempFile, mimetype }] },
  ]);
};

const post = async () => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "POST",
  });
  await handler(req, res);
  return { status: res._getStatusCode(), body: res._getJSONData() };
};

describe("POST /api/resume/parse", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    tempFile = path.join(
      fs.mkdtempSync(path.join(os.tmpdir(), "resume-parse-")),
      "upload",
    );
    fs.writeFileSync(tempFile, "resume");
  });

  afterEach(() => {
    fs.rmSync(path.dirname(tempFile), { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("answers an unsupported file type with 400 and deletes the upload", async () => {
    uploadFile("text/plain");

    const { status, body } = await post();

    expect(status).toBe(400);
    expect(body).toEqual({
      status: false,
      message: "Unsupported file type. Please upload PDF or DOCX.",
    });
    expect(fs.existsSync(tempFile)).toBe(false);
  });

  it("hides the parser's error and stack, and deletes the upload", async () => {
    uploadFile("application/pdf");
    mockPdfParse.mockRejectedValue(new Error("bad XRef entry at /var/task"));

    const { status, body } = await post();

    expect(status).toBe(500);
    expect(body).toEqual({ status: false, message: "Failed to parse resume" });
    expect(JSON.stringify(body)).not.toMatch(/\bat |XRef/);
    expect(fs.existsSync(tempFile)).toBe(false);
  });

  it("returns the skills found in a PDF and deletes the upload", async () => {
    uploadFile("application/pdf");
    mockPdfParse.mockResolvedValue({ text: "Built apps with React and Node" });

    const { status, body } = await post();

    expect(status).toBe(200);
    expect(body.status).toBe(true);
    expect(body.data.skills).toContain("react");
    expect(fs.existsSync(tempFile)).toBe(false);
  });

  it("answers a request without a file with 400", async () => {
    mockFormParse.mockResolvedValue([{}, {}]);

    const { status, body } = await post();

    expect(status).toBe(400);
    expect(body.message).toBe("No resume file provided");
  });
});
