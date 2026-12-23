import { createHash } from "node:crypto";

import { AwsClient } from "aws4fetch";

import { HttpError } from "@/lib/api/errors";

import type { BackupSettings } from "./settings";

export type S3Connection = Pick<
  BackupSettings,
  "endpoint" | "region" | "bucket" | "folder" | "accessKeyId" | "pathStyle"
> & { secretAccessKey: string };

export interface S3Object {
  name: string;
  size: number;
}

const SHORT_MS = 20_000;
/** For a whole backup over a slow connection. */
const TRANSFER_MS = 15 * 60_000;

/** Address of the bucket: `https://endpoint/bucket` or `https://bucket.endpoint`. */
export function bucketUrl({
  endpoint,
  bucket,
  pathStyle,
}: Pick<S3Connection, "endpoint" | "bucket" | "pathStyle">): string {
  if (pathStyle) return `${endpoint}/${bucket}`;
  const url = new URL(endpoint);
  url.hostname = `${bucket}.${url.hostname}`;
  return url.toString().replace(/\/+$/, "");
}

const tag = (xml: string, name: string) =>
  new RegExp(`<${name}>([^<]*)</${name}>`).exec(xml)?.[1] ?? "";

/** Keys and sizes of a ListObjectsV2 answer. */
export function parseList(xml: string): { key: string; size: number }[] {
  return [...xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)].map(([, entry]) => ({
    key: tag(entry, "Key"),
    size: Number(tag(entry, "Size")),
  }));
}

/** The few S3 calls backups need, on objects directly in the configured folder. */
export function s3Client(connection: S3Connection) {
  const { accessKeyId, secretAccessKey, region, folder } = connection;
  const client = new AwsClient({
    accessKeyId,
    secretAccessKey,
    region,
    service: "s3",
    retries: 2,
  });
  const base = bucketUrl(connection);

  async function send(path: string, init: RequestInit, timeoutMs = SHORT_MS): Promise<Response> {
    let response: Response;
    try {
      response = await client.fetch(base + path, {
        ...init,
        // A bucket in another region answers with a redirect that says so
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const cause = err instanceof Error && err.cause instanceof Error ? err.cause.message : "";
      throw new HttpError(502, `S3 storage not reachable${cause && `: ${cause}`}`);
    }
    if (response.ok) return response;
    const body = await response.text().catch(() => "");
    const reason = [tag(body, "Code"), tag(body, "Message")].filter(Boolean).join(": ");
    throw new HttpError(502, `S3 storage refused: ${reason || `status ${response.status}`}`);
  }

  const path = (name: string) => `/${folder}/${name}`;
  return {
    async put(name: string, data: Uint8Array<ArrayBuffer>): Promise<void> {
      const hash = createHash("sha256").update(data).digest("hex");
      const headers = { "x-amz-content-sha256": hash };
      await send(path(name), { method: "PUT", body: data, headers }, TRANSFER_MS);
    },
    get: (name: string) => send(path(name), {}, TRANSFER_MS),
    async remove(name: string): Promise<void> {
      await send(path(name), { method: "DELETE" });
    },
    async list(): Promise<S3Object[]> {
      const prefix = `${folder}/`;
      const objects: S3Object[] = [];
      for (let after = ""; ;) {
        const query = new URLSearchParams({ "list-type": "2", prefix });
        if (after) query.set("start-after", after);
        const xml = await (await send(`/?${query}`, {})).text();
        const page = parseList(xml);
        objects.push(...page.map(({ key, size }) => ({ name: key.slice(prefix.length), size })));
        const last = page.at(-1);
        if (tag(xml, "IsTruncated") !== "true" || !last) return objects;
        after = last.key;
      }
    },
  };
}
