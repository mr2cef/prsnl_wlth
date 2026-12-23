import { describe, expect, it } from "vitest";

import { bucketUrl, parseList } from "../s3";

describe("bucketUrl", () => {
  const endpoint = "https://s3.fr-par.scw.cloud";

  it("puts the bucket into the path or the host name", () => {
    expect(bucketUrl({ endpoint, bucket: "b", pathStyle: true })).toBe(`${endpoint}/b`);
    expect(bucketUrl({ endpoint, bucket: "b", pathStyle: false })).toBe(
      "https://b.s3.fr-par.scw.cloud",
    );
    const local = { endpoint: "http://localhost:9000", bucket: "b" };
    expect(bucketUrl({ ...local, pathStyle: false })).toBe("http://b.localhost:9000");
  });
});

describe("parseList", () => {
  it("reads key and size of every object", () => {
    const xml = `<?xml version="1.0"?><ListBucketResult><Prefix>d/</Prefix>
      <Contents><Key>d/a</Key><ETag>&quot;1&quot;</ETag><Size>12</Size></Contents>
      <Contents>
        <Size>3400</Size><Key>d/b</Key>
      </Contents></ListBucketResult>`;
    expect(parseList(xml)).toEqual([
      { key: "d/a", size: 12 },
      { key: "d/b", size: 3400 },
    ]);
    expect(parseList("<ListBucketResult></ListBucketResult>")).toEqual([]);
  });
});
