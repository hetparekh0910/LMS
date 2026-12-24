import fs from "fs";
import path from "path";
import { getSignedUrl } from "@aws-sdk/cloudfront-signer";
import { config } from "../config";
import { HttpError } from "../middleware/error";

let privateKey: string | null = null;

function loadKey() {
  if (!privateKey) {
    if (config.CLOUDFRONT_PRIVATE_KEY) {
      privateKey = config.CLOUDFRONT_PRIVATE_KEY.replace(/\\n/g, "\n");
    } else {
      const file = path.resolve(__dirname, "../../../../", config.CLOUDFRONT_PRIVATE_KEY_PATH);
      privateKey = fs.readFileSync(file, "utf8");
    }
  }
  return privateKey;
}

// Signed URL for the manifest, with a wildcard policy covering every file of that video.
// The same query string can be appended to rendition playlists and segments.
export function signPlayback(assetId: string, ttlSec = 4 * 60 * 60) {
  const domain = config.CLOUDFRONT_DOMAIN;
  const keyPairId = config.CLOUDFRONT_KEY_PAIR_ID;
  if (!domain || !keyPairId) throw new HttpError(500, "CloudFront is not configured");

  const expires = Math.floor(Date.now() / 1000) + ttlSec;
  const policy = JSON.stringify({
    Statement: [
      {
        Resource: `https://${domain}/hls/${assetId}/*`,
        Condition: { DateLessThan: { "AWS:EpochTime": expires } },
      },
    ],
  });

  const manifestUrl = getSignedUrl({
    url: `https://${domain}/hls/${assetId}/master.m3u8`,
    keyPairId,
    privateKey: loadKey(),
    policy,
  });

  return {
    manifestUrl,
    query: new URL(manifestUrl).search.slice(1), // Policy=...&Signature=...&Key-Pair-Id=...
    expiresAt: new Date(expires * 1000).toISOString(),
  };
}