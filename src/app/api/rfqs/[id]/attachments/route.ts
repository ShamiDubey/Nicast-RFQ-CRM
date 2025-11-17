import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { db } from "@/lib/db";
import { rfqs, rfqAttachments, rfqTimeline } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { withAuth, withRateLimit, withValidation } from "@/lib/api/middleware";
import { apiSuccess, apiError } from "@/lib/api/response";
import { attachmentUploadSchema } from "@/lib/validations/rfq";

// ── R2 Client ────────────────────────────────────────────────────────────────

function createR2Client(): S3Client {
  return new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });
}

// ── POST /api/rfqs/[id]/attachments — Generate presigned upload URL ─────────

export const POST = withRateLimit(
  withAuth(
    async (req, { params, session }) => {
      const id = params.id as string;

      const { data, error } = await withValidation(
        req,
        attachmentUploadSchema,
      );
      if (error) return error;

      // Verify RFQ exists
      const [rfq] = await db
        .select({ id: rfqs.id, rfqNumber: rfqs.rfqNumber })
        .from(rfqs)
        .where(eq(rfqs.id, id))
        .limit(1);

      if (!rfq) {
        return apiError("RFQ not found", 404);
      }

      // Build the S3 key
      const timestamp = Date.now();
      const sanitizedFileName = data.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
      const s3Key = `rfqs/${id}/${data.fileType}/${timestamp}-${sanitizedFileName}`;
      const bucketName = process.env.R2_BUCKET_NAME!;

      // Generate presigned URL
      const r2Client = createR2Client();
      const command = new PutObjectCommand({
        Bucket: bucketName,
        Key: s3Key,
        ContentType: data.mimeType,
        ContentLength: data.fileSizeBytes,
        Metadata: {
          rfqId: id,
          uploadedBy: session.user.id,
          fileType: data.fileType,
        },
      });

      const presignedUrl = await getSignedUrl(r2Client, command, {
        expiresIn: 3600, // 1 hour
      });

      // Insert attachment record
      const [attachment] = await db
        .insert(rfqAttachments)
        .values({
          rfqId: id,
          fileName: data.fileName,
          fileType: data.fileType,
          mimeType: data.mimeType,
          fileSizeBytes: data.fileSizeBytes,
          s3Key,
          s3Bucket: bucketName,
          rfqPartId: data.rfqPartId,
          uploadedBy: session.user.id,
          description: data.description,
        })
        .returning();

      // Write to timeline
      await db.insert(rfqTimeline).values({
        rfqId: id,
        eventType: "attachment_uploaded",
        title: `Attachment uploaded: ${data.fileName}`,
        description: `${session.user.name} uploaded ${data.fileName} (${data.fileType})`,
        actorId: session.user.id,
        actorName: session.user.name,
        metadata: {
          attachmentId: attachment!.id,
          fileName: data.fileName,
          fileType: data.fileType,
          mimeType: data.mimeType,
          fileSizeBytes: data.fileSizeBytes,
        },
      });

      return apiSuccess(
        {
          attachment,
          presignedUrl,
          expiresIn: 3600,
        },
        201,
      );
    },
    [
      "super_admin",
      "admin",
      "marketing_lead",
      "marketing_member",
      "qnpd_engineer",
    ],
  ),
);
