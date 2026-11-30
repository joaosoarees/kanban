import { beforeAll, describe, expect, it } from "vitest";
import cors from "../../docker/seaweedfs/cors.json";
import { signUpload } from "./storage";

const KEY =
  "attachments/01a21e59-e2f6-7657-b816-ce9f42cd41d0/01a21e59-e2f8-70a9-8d18-85355a81bff8/01a21e59-e2f9-7d3c-9a0e-6c1f1d0a2b3c.png";
const BROWSER_SET_HEADERS = new Set(["host", "content-length"]);

const [rule] = cors.CORSRules;
const allowedHeaders = rule.AllowedHeaders.toSorted();

beforeAll(() => {
  process.env.ATTACHMENTS_BUCKET = "kanban-attachments";
  process.env.ATTACHMENTS_REGION = "us-east-1";
  process.env.ATTACHMENTS_ACCESS_KEY_ID = "test";
  process.env.ATTACHMENTS_SECRET_ACCESS_KEY = "test-secret";
  process.env.ATTACHMENTS_ENDPOINT = "http://localhost:8333";
});

describe("signUpload", () => {
  it("should tell the browser to send exactly the headers the bucket CORS allows", async () => {
    const upload = await signUpload(KEY, "image/png", 1024);

    expect(Object.keys(upload.headers).toSorted()).toEqual(allowedHeaders);
  });

  it("should sign only the headers the bucket CORS allows besides the ones the browser sets", async () => {
    const upload = await signUpload(KEY, "image/png", 1024);

    const signed = new URL(upload.url).searchParams
      .get("X-Amz-SignedHeaders")
      ?.split(";")
      .filter((header) => !BROWSER_SET_HEADERS.has(header))
      .toSorted();
    expect(signed).toEqual(allowedHeaders);
  });

  it("should carry no checksum of an empty body in the URL", async () => {
    const upload = await signUpload(KEY, "image/png", 1024);

    const query = [...new URL(upload.url).searchParams.keys()];
    expect(query.filter((name) => name.includes("checksum"))).toEqual([]);
  });

  it("should allow only PUT from the browser", () => {
    expect(rule.AllowedMethods).toEqual(["PUT"]);
  });
});
