import "server-only";
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  NotFound,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const UPLOAD_URL_SECONDS = 60;
const DELETE_BATCH = 1000;

type Storage = { bucket: string; server: S3Client; signer: S3Client };

let storage: Storage | undefined;

function requireEnv(name: string) {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`${name} must be set to store attachments.`);
  }
  return value;
}

function optionalEnv(name: string) {
  const value = process.env[name];
  return value === undefined || value === "" ? undefined : value;
}

function createClient(endpoint: string | undefined) {
  return new S3Client({
    region: requireEnv("ATTACHMENTS_REGION"),
    credentials: {
      accessKeyId: requireEnv("ATTACHMENTS_ACCESS_KEY_ID"),
      secretAccessKey: requireEnv("ATTACHMENTS_SECRET_ACCESS_KEY"),
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    ...(endpoint === undefined ? {} : { endpoint, forcePathStyle: true }),
  });
}

function getStorage() {
  if (!storage) {
    const endpoint = optionalEnv("ATTACHMENTS_ENDPOINT");
    storage = {
      bucket: requireEnv("ATTACHMENTS_BUCKET"),
      server: createClient(endpoint),
      signer: createClient(
        optionalEnv("ATTACHMENTS_PUBLIC_ENDPOINT") ?? endpoint,
      ),
    };
  }
  return storage;
}

export function uploadHeaders(contentType: string) {
  return { "content-type": contentType, "if-none-match": "*" };
}

export type SignedUpload = {
  url: string;
  headers: Record<string, string>;
  expiresAt: string;
};

export async function signUpload(
  key: string,
  contentType: string,
  size: number,
): Promise<SignedUpload> {
  const { bucket, signer } = getStorage();
  const signedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  const url: string = await getSignedUrl(
    signer,
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
      ContentLength: size,
      IfNoneMatch: "*",
    }),
    {
      expiresIn: UPLOAD_URL_SECONDS,
      signingDate: signedAt,
      signableHeaders: new Set(["content-type"]),
    },
  );
  return {
    url,
    headers: uploadHeaders(contentType),
    expiresAt: new Date(
      signedAt.getTime() + UPLOAD_URL_SECONDS * 1000,
    ).toISOString(),
  };
}

export async function signDownload(
  key: string,
  {
    contentType,
    disposition,
    expiresIn,
  }: { contentType: string; disposition: string; expiresIn: number },
) {
  const { bucket, signer } = getStorage();
  const url: string = await getSignedUrl(
    signer,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentDisposition: disposition,
      ResponseContentType: contentType,
      ResponseCacheControl: "private, no-store",
    }),
    { expiresIn },
  );
  return url;
}

export type StoredObject = {
  size: number | undefined;
  contentType: string | undefined;
  contentEncoding: string | undefined;
};

export async function headObject(key: string): Promise<StoredObject | null> {
  const { bucket, server } = getStorage();
  try {
    const head = await server.send(
      new HeadObjectCommand({ Bucket: bucket, Key: key }),
    );
    return {
      size: head.ContentLength,
      contentType: head.ContentType,
      contentEncoding: head.ContentEncoding,
    };
  } catch (error) {
    if (error instanceof NotFound) {
      return null;
    }
    throw error;
  }
}

export async function deleteObject(key: string) {
  const { bucket, server } = getStorage();
  await server.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

export async function deleteObjects(keys: string[]) {
  const { bucket, server } = getStorage();
  const batches = Array.from(
    { length: Math.ceil(keys.length / DELETE_BATCH) },
    (_, index) => keys.slice(index * DELETE_BATCH, (index + 1) * DELETE_BATCH),
  );
  const results = await Promise.all(
    batches.map(async (batch) =>
      server.send(
        new DeleteObjectsCommand({
          Bucket: bucket,
          Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
        }),
      ),
    ),
  );
  const errors = results.flatMap(({ Errors }) => Errors ?? []);
  if (errors.length > 0) {
    throw new Error(
      `Could not delete ${errors.length} attachment objects: ${errors[0]?.Code}`,
    );
  }
}

export type ListedObject = { key: string; lastModified: Date };

export async function forEachObjectPage(
  prefix: string,
  visit: (objects: ListedObject[]) => Promise<void>,
  token?: string,
): Promise<void> {
  const { bucket, server } = getStorage();
  const page = await server.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix,
      ContinuationToken: token,
    }),
  );
  await visit(
    (page.Contents ?? []).flatMap(({ Key, LastModified }) =>
      Key === undefined || LastModified === undefined
        ? []
        : [{ key: Key, lastModified: LastModified }],
    ),
  );
  if (page.IsTruncated === true && page.NextContinuationToken !== undefined) {
    await forEachObjectPage(prefix, visit, page.NextContinuationToken);
  }
}

export async function deletePrefix(prefix: string) {
  await forEachObjectPage(prefix, async (objects) => {
    await deleteObjects(objects.map(({ key }) => key));
  });
}
