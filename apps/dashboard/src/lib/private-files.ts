import "server-only";

export async function getPrivateFiles() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  const bucket = process.env.R2_BUCKET || process.env.R2_BUCKET_NAME;
  if (!bucket || !R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) return null;
  const [{ Files }, { r2 }] = await Promise.all([import("files-sdk"), import("files-sdk/r2")]);
  return new Files({ adapter: r2({
    bucket, accountId: R2_ACCOUNT_ID, accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY,
  }) });
}
