import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// ── Constants ─────────────────────────────────────────────────────────────────

const MAX_UPLOAD_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
const UPLOAD_URL_EXPIRY_SECONDS = 15 * 60; // 15 minutes
const ATTACHMENT_DOWNLOAD_EXPIRY_SECONDS = 60 * 60; // 60 minutes
const QUOTATION_DOWNLOAD_EXPIRY_SECONDS = 30 * 24 * 60 * 60; // 30 days

const ALLOWED_CONTENT_TYPES: ReadonlySet<string> = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // xlsx
  "application/vnd.ms-excel", // xls
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // docx
  "application/msword", // doc
  "application/dxf",
  "application/acad",
  "application/x-autocad",
  "application/step",
  "model/step",
  "text/plain",
  "text/csv",
]);

// ── Types ─────────────────────────────────────────────────────────────────────

export interface PresignedUploadResult {
  readonly success: boolean;
  readonly uploadUrl: string | null;
  readonly key: string | null;
  readonly expiresAt: Date | null;
  readonly error: string | null;
}

export interface PresignedDownloadResult {
  readonly success: boolean;
  readonly downloadUrl: string | null;
  readonly expiresAt: Date | null;
  readonly error: string | null;
}

export interface DeleteResult {
  readonly success: boolean;
  readonly error: string | null;
}

// ── S3 Client Singleton ──────────────────────────────────────────────────────

let s3ClientInstance: S3Client | null = null;

function getS3Client(): S3Client {
  if (s3ClientInstance !== null) {
    return s3ClientInstance;
  }

  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) " +
        "must be set in environment variables."
    );
  }

  s3ClientInstance = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  return s3ClientInstance;
}

function getBucketName(): string {
  const bucketName = process.env.R2_BUCKET_NAME;
  if (!bucketName) {
    throw new Error(
      "R2_BUCKET_NAME environment variable is not set. " +
        "Please add it to your .env.local file."
    );
  }
  return bucketName;
}

// ── Key Generation ───────────────────────────────────────────────────────────

function buildObjectKey(rfqId: string, fileName: string): string {
  // Sanitize filename: remove path traversal, special characters
  const sanitized = fileName
    .replace(/\.\./g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 255);

  return `rfqs/${rfqId}/${sanitized}`;
}

// ── Retry with Exponential Backoff ───────────────────────────────────────────

const MAX_RETRIES = 3;
const BASE_RETRY_DELAY_MS = 500;

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt < MAX_RETRIES - 1) {
        const delayMs = BASE_RETRY_DELAY_MS * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError ?? new Error("Retry failed with unknown error");
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Generate a presigned PUT URL for file upload.
 * Enforces 50 MB limit and 15-minute expiry.
 */
export async function generateUploadUrl(
  rfqId: string,
  fileName: string,
  contentType: string,
): Promise<PresignedUploadResult> {
  // Validate content type
  if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
    return {
      success: false,
      uploadUrl: null,
      key: null,
      expiresAt: null,
      error: `Content type "${contentType}" is not allowed. Allowed types: ${[...ALLOWED_CONTENT_TYPES].join(", ")}`,
    };
  }

  // Validate inputs
  if (!rfqId || rfqId.trim().length === 0) {
    return {
      success: false,
      uploadUrl: null,
      key: null,
      expiresAt: null,
      error: "RFQ ID is required",
    };
  }

  if (!fileName || fileName.trim().length === 0) {
    return {
      success: false,
      uploadUrl: null,
      key: null,
      expiresAt: null,
      error: "File name is required",
    };
  }

  try {
    const client = getS3Client();
    const bucket = getBucketName();
    const key = buildObjectKey(rfqId, fileName);

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
      ContentLength: MAX_UPLOAD_SIZE_BYTES, // R2 will enforce this as max
      Metadata: {
        "rfq-id": rfqId,
        "original-filename": fileName,
        "uploaded-at": new Date().toISOString(),
      },
    });

    const uploadUrl = await withRetry(() =>
      getSignedUrl(client, command, {
        expiresIn: UPLOAD_URL_EXPIRY_SECONDS,
      }),
    );

    const expiresAt = new Date(
      Date.now() + UPLOAD_URL_EXPIRY_SECONDS * 1000,
    );

    return {
      success: true,
      uploadUrl,
      key,
      expiresAt,
      error: null,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);
    console.error(
      `[R2] Failed to generate upload URL for RFQ ${rfqId}: ${errorMessage}`,
    );

    return {
      success: false,
      uploadUrl: null,
      key: null,
      expiresAt: null,
      error: errorMessage,
    };
  }
}

/**
 * Generate a presigned GET URL for file download.
 * Uses 60-minute expiry for attachments, 30-day expiry for quotation PDFs.
 */
export async function generateDownloadUrl(
  rfqId: string,
  fileName: string,
): Promise<PresignedDownloadResult> {
  if (!rfqId || rfqId.trim().length === 0) {
    return {
      success: false,
      downloadUrl: null,
      expiresAt: null,
      error: "RFQ ID is required",
    };
  }

  if (!fileName || fileName.trim().length === 0) {
    return {
      success: false,
      downloadUrl: null,
      expiresAt: null,
      error: "File name is required",
    };
  }

  try {
    const client = getS3Client();
    const bucket = getBucketName();
    const key = buildObjectKey(rfqId, fileName);

    // Quotation PDFs get a longer expiry
    const isQuotationPdf =
      fileName.toLowerCase().includes("quotation") &&
      fileName.toLowerCase().endsWith(".pdf");
    const expirySeconds = isQuotationPdf
      ? QUOTATION_DOWNLOAD_EXPIRY_SECONDS
      : ATTACHMENT_DOWNLOAD_EXPIRY_SECONDS;

    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${fileName}"`,
    });

    const downloadUrl = await withRetry(() =>
      getSignedUrl(client, command, {
        expiresIn: expirySeconds,
      }),
    );

    const expiresAt = new Date(Date.now() + expirySeconds * 1000);

    return {
      success: true,
      downloadUrl,
      expiresAt,
      error: null,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);
    console.error(
      `[R2] Failed to generate download URL for RFQ ${rfqId}: ${errorMessage}`,
    );

    return {
      success: false,
      downloadUrl: null,
      expiresAt: null,
      error: errorMessage,
    };
  }
}

/**
 * Delete a file from R2 storage.
 */
export async function deleteFile(key: string): Promise<DeleteResult> {
  if (!key || key.trim().length === 0) {
    return {
      success: false,
      error: "Object key is required",
    };
  }

  try {
    const client = getS3Client();
    const bucket = getBucketName();

    const command = new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    });

    await withRetry(() => client.send(command));

    console.info(`[R2] File deleted: ${key}`);

    return {
      success: true,
      error: null,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);
    console.error(`[R2] Failed to delete file ${key}: ${errorMessage}`);

    return {
      success: false,
      error: errorMessage,
    };
  }
}

// ── Exports ──────────────────────────────────────────────────────────────────

export {
  MAX_UPLOAD_SIZE_BYTES,
  UPLOAD_URL_EXPIRY_SECONDS,
  ATTACHMENT_DOWNLOAD_EXPIRY_SECONDS,
  QUOTATION_DOWNLOAD_EXPIRY_SECONDS,
  ALLOWED_CONTENT_TYPES,
  buildObjectKey,
};
