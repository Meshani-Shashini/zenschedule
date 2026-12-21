import { ConflictError } from "./recordSync";

const API = "https://www.googleapis.com/";
const RECORD_FILE_NAME = "zs_data_v1.json";
const SAFETY_FILE_PREFIX = "zs_presync";
export const PRESYNC_BACKUP_KEY = "zs_presync_backup";
export const PRESYNC_SAFETY_DEVICE_KEY = "zs_presync_safety_device";
export const PRESYNC_PROMPT_DEVICE_KEY = "zs_presync_prompt_device";
export const PRESYNC_IMAGES_OMITTED_KEY = "zs_presync_images_omitted";
export const DRIVE_SAFETY_IMAGE_LIMIT = 4 * 1024 * 1024;
const IMAGE_FIELDS = ["receiptId", "rcpt", "img"];

const responseError = (response) => {
  if ([401, 403].includes(response.status)) {
    const error = new Error("Google session expired. Tap Connect to sign in again");
    error.status = response.status;
    return error;
  }
  return new Error("Google Drive error " + response.status);
};

const assertOk = (response, onAuthError) => {
  if (!response.ok) {
    const error = responseError(response);
    if ([401, 403].includes(response.status)) onAuthError?.(error);
    throw error;
  }
  return response;
};

const sameVersion = (expected, actual) => {
  if (expected == null || actual == null) return expected == null && actual == null;
  return ["id", "version", "modifiedTime", "md5Checksum"]
    .every((key) => expected[key] === actual[key]);
};

const fileSearchUrl = () => API + "drive/v3/files?spaces=appDataFolder&orderBy=modifiedTime%20desc"
  + "&fields=files(id,name,modifiedTime,version,md5Checksum)"
  + "&q=" + encodeURIComponent(`name='${RECORD_FILE_NAME}' and trashed=false`);

const getAuthHeaders = async (getToken) => ({
  Authorization: "Bearer " + await getToken(),
});

const multipartBody = (metadata, data, boundary) =>
  "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"
  + JSON.stringify(metadata)
  + "\r\n--" + boundary + "\r\nContent-Type: application/json\r\n\r\n"
  + JSON.stringify(data)
  + "\r\n--" + boundary + "--";

const uploadNewFile = async ({ fetchImpl, headers, name, data, onAuthError }) => {
  const boundary = "zs" + Date.now().toString(36);
  return assertOk(await fetchImpl(API + "upload/drive/v3/files?uploadType=multipart", {
    method: "POST",
    headers: { ...headers, "Content-Type": "multipart/related; boundary=" + boundary },
    body: multipartBody({ name, parents: ["appDataFolder"] }, data, boundary),
  }), onAuthError);
};

export const withoutImageData = (state) => {
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new TypeError("A backup state object is required.");
  }
  const { images, ...backup } = state;
  const stripRows = (rows) => rows.map((row) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) return row;
    const copy = { ...row };
    for (const field of IMAGE_FIELDS) delete copy[field];
    return copy;
  });
  for (const collection of ["extras", "backlog", "ledger"]) {
    if (Array.isArray(backup[collection])) backup[collection] = stripRows(backup[collection]);
  }
  return backup;
};

export const prepareSafetyCopyData = (backup, limit = DRIVE_SAFETY_IMAGE_LIMIT) => {
  const json = JSON.stringify(backup);
  if (new TextEncoder().encode(json).byteLength <= limit) {
    return { data: backup, imagesOmitted: false };
  }
  return { data: withoutImageData(backup), imagesOmitted: true };
};

export const createSafetyGatedTransport = (transport, beforeFirstWrite) => {
  if (!transport || typeof transport.read !== "function" ||
      typeof transport.write !== "function" || typeof beforeFirstWrite !== "function") {
    throw new TypeError("A transport and beforeFirstWrite callback are required.");
  }
  return {
    read: (...args) => transport.read(...args),
    write: async (...args) => {
      await beforeFirstWrite();
      return transport.write(...args);
    },
  };
};

export const createDriveRecordTransport = ({
  getToken,
  fetchImpl = globalThis.fetch,
  onAuthError,
} = {}) => {
  if (typeof getToken !== "function" || typeof fetchImpl !== "function") {
    throw new TypeError("Drive record transport requires getToken() and fetch().");
  }

  const read = async () => {
    const headers = await getAuthHeaders(getToken);
    const listResponse = await fetchImpl(fileSearchUrl(), { headers });
    const file = (await assertOk(listResponse, onAuthError).json()).files?.[0];
    if (!file) return null;

    const metadataResponse = assertOk(await fetchImpl(
      API + "drive/v3/files/" + encodeURIComponent(file.id)
        + "?fields=id,name,modifiedTime,version,md5Checksum",
      { headers },
    ), onAuthError);
    const metadata = await metadataResponse.json();
    const mediaResponse = assertOk(await fetchImpl(
      API + "drive/v3/files/" + encodeURIComponent(file.id) + "?alt=media",
      { headers },
    ), onAuthError);
    const version = {
      id: metadata.id,
      version: metadata.version,
      modifiedTime: metadata.modifiedTime,
      md5Checksum: metadata.md5Checksum,
      etag: metadataResponse.headers?.get?.("etag") || null,
    };
    return { data: await mediaResponse.json(), version };
  };

  const write = async (data, expectedVersion) => {
    const current = await read();
    const currentVersion = current?.version ?? null;
    if (!sameVersion(expectedVersion ?? null, currentVersion)) throw new ConflictError();

    const headers = await getAuthHeaders(getToken);
    if (!current) {
      await uploadNewFile({ fetchImpl, headers, name: RECORD_FILE_NAME, data, onAuthError });
      return;
    }

    const url = API + "upload/drive/v3/files/" + encodeURIComponent(currentVersion.id)
      + "?uploadType=media";
    const upload = (ifMatch) => fetchImpl(url, {
      method: "PATCH",
      headers: {
        ...headers,
        "Content-Type": "application/json",
        ...(ifMatch ? { "If-Match": ifMatch } : {}),
      },
      body: JSON.stringify(data),
    });

    let response;
    try {
      response = await upload(currentVersion.etag);
    } catch (error) {
      if (!currentVersion.etag) throw error;
      const latest = await read();
      if (!sameVersion(expectedVersion, latest?.version ?? null)) throw new ConflictError();
      response = await upload(null);
    }
    if (response.status === 412) throw new ConflictError();
    if (currentVersion.etag && [400, 405, 501].includes(response.status)) {
      const latest = await read();
      if (!sameVersion(expectedVersion, latest?.version ?? null)) throw new ConflictError();
      response = await upload(null);
    }
    if (response.status === 412) throw new ConflictError();
    assertOk(response, onAuthError);
  };

  return { read, write };
};

export const uploadDriveSafetyCopy = async ({
  getToken,
  fetchImpl = globalThis.fetch,
  data,
  deviceId,
  now = Date.now(),
  onAuthError,
} = {}) => {
  if (!deviceId || !Number.isFinite(now)) {
    throw new TypeError("Drive safety copy requires a device ID and timestamp.");
  }
  const headers = await getAuthHeaders(getToken);
  const name = `${SAFETY_FILE_PREFIX}_${deviceId}_${now}.json`;
  await uploadNewFile({ fetchImpl, headers, name, data, onAuthError });
  return name;
};

export const driveVersionsMatch = sameVersion;
