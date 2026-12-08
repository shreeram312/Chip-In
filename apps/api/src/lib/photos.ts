import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env } from "../env";

/** Where trip photos are kept. Swapped for an in-memory store in tests. */
export type PhotoStore = {
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  /** The address phones load the photo from. */
  publicUrl(key: string): string;
};

const BUCKET = "trip-photos";

/**
 * Neon Object Storage (S3-compatible). The bucket is public to read, so a photo
 * is served straight from storage to phones, which cache it; each photo gets a
 * new random key, so a cached copy never goes stale. Returns null when the
 * storage settings are missing, which turns photo uploads off.
 */
export function createNeonPhotoStore(): PhotoStore | null {
  const { AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION } = env;
  if (!AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY || !AWS_ENDPOINT_URL_S3 || !AWS_REGION) {
    return null;
  }
  const endpoint = AWS_ENDPOINT_URL_S3.replace(/\/+$/, "");
  const s3 = new S3Client({
    endpoint,
    region: AWS_REGION,
    credentials: { accessKeyId: AWS_ACCESS_KEY_ID, secretAccessKey: AWS_SECRET_ACCESS_KEY },
    // Neon only supports path-style addresses (endpoint/bucket/key).
    forcePathStyle: true,
  });

  return {
    async put(key, bytes, contentType) {
      await s3.send(
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: key,
          Body: bytes,
          ContentType: contentType,
          // The key changes whenever the photo does, so it can be cached for good.
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
    },
    async delete(key) {
      await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
    },
    publicUrl(key) {
      return `${endpoint}/${BUCKET}/${key}`;
    },
  };
}
