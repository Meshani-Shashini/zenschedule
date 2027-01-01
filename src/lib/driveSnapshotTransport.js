const API = "https://www.googleapis.com/";
export const DRIVE_SNAPSHOT_NAME = "zenschedule_backup.json.gz";

const assertOk = async (response, onAuthError) => {
  if (response.ok) return response;
  let apiError;
  try {
    apiError = (await response.clone().json()).error;
  } catch {
    apiError = null;
  }
  const apiMessage = typeof apiError === "string" ? apiError : apiError?.message;
  const code = apiError?.status || apiError?.errors?.[0]?.reason || `HTTP_${response.status}`;
  const error = new Error(
    `Google Drive API request failed (${response.status})${apiMessage ? `: ${apiMessage}` : "."}`,
  );
  error.code = code;
  error.status = response.status;
  if ([401, 403].includes(response.status)) onAuthError?.(error);
  throw error;
};

const toBytes = (value) => {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  throw new TypeError("A binary Drive snapshot is required.");
};

const multipartBody = (metadata, bytes, boundary) => new Blob([
  `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
  JSON.stringify(metadata),
  `\r\n--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`,
  bytes,
  `\r\n--${boundary}--`,
]);

export const createDriveSnapshotTransport = ({
  getToken,
  fetchImpl = globalThis.fetch,
  onAuthError,
} = {}) => {
  if (typeof getToken !== "function" || typeof fetchImpl !== "function") {
    throw new TypeError("Drive snapshot transport requires getToken() and fetch().");
  }

  const headers = async () => ({ Authorization: "Bearer " + await getToken() });

  const find = async () => {
    const query = encodeURIComponent(`name='${DRIVE_SNAPSHOT_NAME}' and trashed=false`);
    const response = await assertOk(await fetchImpl(
      `${API}drive/v3/files?spaces=appDataFolder&fields=files(id,name,md5Checksum,appProperties)&q=${query}`,
      { headers: await headers() },
    ), onAuthError);
    return (await response.json()).files?.[0] || null;
  };

  const upload = async ({ file, bytes: inputBytes, md5 }) => {
    const bytes = toBytes(inputBytes);
    if (!md5) throw new TypeError("Drive backup upload requires a checksum.");
    const current = await find();
    if (!file && current) {
      const error = new Error("A Drive snapshot was created on another device. Sync again to review it.");
      error.code = "DRIVE_SNAPSHOT_CONFLICT";
      throw error;
    }
    if (file && (!current || current.id !== file.id || current.md5Checksum !== file.md5Checksum)) {
      const error = new Error("The Drive snapshot changed on another device. Sync again to review the latest version.");
      error.code = "DRIVE_SNAPSHOT_CONFLICT";
      throw error;
    }
    const boundary = "zs-backup-" + crypto.randomUUID();
    const authHeaders = await headers();
    const responseFields = "&fields=id,md5Checksum";
    let response;
    if (!current) {
      response = await fetchImpl(`${API}upload/drive/v3/files?uploadType=multipart${responseFields}`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": `multipart/related; boundary=${boundary}` },
        body: multipartBody({ name: DRIVE_SNAPSHOT_NAME, parents: ["appDataFolder"] }, bytes, boundary),
      });
    } else {
      response = await fetchImpl(
        `${API}upload/drive/v3/files/${encodeURIComponent(current.id)}?uploadType=multipart${responseFields}`,
        {
          method: "PATCH",
          headers: { ...authHeaders, "Content-Type": `multipart/related; boundary=${boundary}` },
          body: multipartBody({}, bytes, boundary),
        },
      );
    }
    const uploadedResponse = await assertOk(response, onAuthError);
    const uploaded = await uploadedResponse.json();
    if (uploaded.md5Checksum && uploaded.md5Checksum !== md5) {
      throw new Error("Google Drive returned a different snapshot checksum after upload.");
    }
    const verified = await find();
    if (!verified || verified.md5Checksum !== md5) {
      throw new Error("Google Drive could not verify the uploaded snapshot checksum.");
    }
    return { uploaded: true, md5 };
  };

  return { find, upload };
};
