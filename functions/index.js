const functions = require("firebase-functions");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();
const bucket = admin.storage().bucket();
const PORTAL_HANDLER_VERSION = "20260616d";
const FREE_ASTRO_BASE_URL = "https://api.freeastroapi.com";
const FREE_ASTRO_ENDPOINTS = {
  chart: "/api/v2/vedic/chart",
  calculate: "/api/v2/vedic/calculate",
  visualChart: "/api/v2/vedic/chart",
  dasha: "/api/v2/vedic/dasha",
  dashaFacts: "/api/v2/vedic/dasha/insights",
  gochar: "/api/v2/vedic/gochar/timeline",
  gocharFacts: "/api/v2/vedic/gochar/timeline/insights",
  yogas: "/api/v2/vedic/yogas",
  strength: "/api/v2/vedic/strength",
  vargas: "/api/v2/vedic/vargas",
  panchang: "/api/v2/vedic/panchang",
  muhurat: "/api/v2/vedic/muhurat",
  match: "/api/v2/vedic/match",
  compatibility: "/api/v2/vedic/compatibility",
  personal: "/api/v2/vedic/personal",
  lookup: "/api/v2/geo/search"
};

function setCors(res) {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function cleanAstroPayload(payload) {
  if (!payload || typeof payload !== "object") {
    return {};
  }
  return JSON.parse(JSON.stringify(payload));
}

const astroApiProxyHandler = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }
  if (req.method !== "POST") {
    return res.status(405).json({success: false, error: "Only POST requests allowed"});
  }

  const apiKey = process.env.FREEASTRO_API_KEY;
  const action = String(req.body?.action || "").trim();
  const endpoint = FREE_ASTRO_ENDPOINTS[action];
  const payload = cleanAstroPayload(req.body?.payload || {});
  const customerId = String(req.body?.customerId || "").slice(0, 120);
  const moduleName = String(req.body?.moduleName || action || "astro").slice(0, 120);

  if (!apiKey) {
    await db.collection("astro_api_logs").add({
      endpoint: endpoint || action || "",
      requestPayload: payload,
      responseStatus: 500,
      success: false,
      errorMessage: "FREEASTRO_API_KEY is not configured",
      customerId,
      moduleName,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    return res.status(500).json({
      success: false,
      error: "Astro API key is not configured on server."
    });
  }

  if (!endpoint) {
    return res.status(400).json({success: false, error: "Invalid astro API action"});
  }

  try {
    const response = await fetch(`${FREE_ASTRO_BASE_URL}${endpoint}`, {
      method: action === "lookup" ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey
      },
      body: action === "lookup" ? undefined : JSON.stringify(payload)
    });
    const text = await response.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch (error) {
      data = {raw: text};
    }

    await db.collection("astro_api_logs").add({
      endpoint,
      requestPayload: payload,
      responseStatus: response.status,
      success: response.ok,
      errorMessage: response.ok ? "" : JSON.stringify(data).slice(0, 1000),
      customerId,
      moduleName,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    return res.status(response.ok ? 200 : response.status).json({
      success: response.ok,
      action,
      endpoint,
      data
    });
  } catch (error) {
    console.error("Astro API proxy error", error);
    await db.collection("astro_api_logs").add({
      endpoint,
      requestPayload: payload,
      responseStatus: 500,
      success: false,
      errorMessage: String(error.message || error).slice(0, 1000),
      customerId,
      moduleName,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    return res.status(500).json({
      success: false,
      error: "Astro API request failed"
    });
  }
};

const clientPortalHandler = async (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  if (req.method !== "GET") {
    return res.status(405).json({success: false, error: "Only GET requests allowed"});
  }

  try {
    const token = String(req.query.token || "").trim().replace(/[^A-Za-z0-9]/g, "");
    const preferredFileName = String(req.query.fileName || "").trim();
    const normalizeFileKey = value => String(value || "")
      .toLowerCase()
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/\s+/g, " ");

    if (!token || token.length < 20) {
      return res.status(400).json({success: false, error: "Invalid token"});
    }

    const portalLinkDoc = await db.collection("portalLinks").doc(token).get();
    let clientDoc = null;
    let linkScope = null;

    if (portalLinkDoc.exists) {
      const portalLink = portalLinkDoc.data() || {};
      if (portalLink.status && portalLink.status !== "active") {
        return res.status(404).json({success: false, error: "Portal link not found"});
      }
      if (!portalLink.clientId) {
        return res.status(404).json({success: false, error: "Portal link not found"});
      }
      const linkedClientDoc = await db.collection("clients").doc(portalLink.clientId).get();
      if (!linkedClientDoc.exists) {
        return res.status(404).json({success: false, error: "Portal link not found"});
      }
      clientDoc = linkedClientDoc;
      linkScope = {
        filePath: portalLink.filePath || "",
        folderPath: portalLink.folderPath || "",
        filePaths: Array.isArray(portalLink.filePaths) ? portalLink.filePaths : [],
        libraryFilePaths: Array.isArray(portalLink.libraryFilePaths) ? portalLink.libraryFilePaths : []
      };
    } else {
      const snapshot = await db
        .collection("clients")
        .where("accessToken", "==", token)
        .limit(1)
        .get();

      if (snapshot.empty) {
        return res.status(404).json({success: false, error: "Portal link not found"});
      }

      clientDoc = snapshot.docs[0];
    }

    const client = clientDoc.data();
    const clientName = client.fullName || "";
    const storageFolderName = client.folderSafeName || client.legacyFullName || client.fullName || "";
    const prefix = `clients/${storageFolderName}/`;
    const scope = linkScope || client.portalShareScope || {};
    const scopedFilePath = String(scope.filePath || "");
    const scopedFolderPath = String(scope.folderPath || "");
    const scopedFilePaths = Array.isArray(scope.filePaths)
      ? scope.filePaths.filter(path => typeof path === "string" && path.startsWith("clients/"))
      : [];
    const libraryFilePaths = Array.isArray(scope.libraryFilePaths)
      ? scope.libraryFilePaths.filter(path => typeof path === "string" && path.startsWith("library/"))
      : [];
    const listPrefix = scopedFilePath
      ? scopedFilePath
      : (scopedFolderPath ? `${scopedFolderPath.replace(/\/+$/, "")}/` : prefix);
    const directFilePaths = scopedFilePaths.length
      ? scopedFilePaths
      : (scopedFilePath ? [scopedFilePath] : libraryFilePaths);
    const [files] = directFilePaths.length
      ? [directFilePaths.map(path => bucket.file(path))]
      : await bucket.getFiles({prefix: listPrefix});
    const sourceFiles = files || [];
    const fileNameHint = preferredFileName ? preferredFileName.replace(/\s+/g, "-") : "";
    const resolvedFiles = [];
    for (const file of sourceFiles) {
      try {
        const [exists] = await file.exists();
        if (exists) {
          resolvedFiles.push(file);
        }
      } catch (error) {
        // Try fallback resolution below.
      }
    }
    let finalFiles = resolvedFiles;
    if (!finalFiles.length && fileNameHint) {
      try {
        const [scopedBucketFiles] = await bucket.getFiles({ prefix: prefix });
        finalFiles = scopedBucketFiles.filter(file => {
          const baseName = file.name.split("/").pop() || "";
          return baseName === fileNameHint || normalizeFileKey(baseName) === normalizeFileKey(fileNameHint);
        });
      } catch (error) {
        console.warn("Unable to resolve preferred file name in client prefix", error);
      }
    }
    if (!finalFiles.length && fileNameHint) {
      try {
        const [allClientFiles] = await bucket.getFiles({ prefix: "clients/" });
        finalFiles = allClientFiles.filter(file => {
          const baseName = file.name.split("/").pop() || "";
          return baseName === fileNameHint || normalizeFileKey(baseName) === normalizeFileKey(fileNameHint);
        });
      } catch (error) {
        console.warn("Unable to resolve preferred file name globally", error);
      }
    }
    if (!finalFiles.length) {
      finalFiles = sourceFiles;
    }
    const expires = Date.now() + (60 * 60 * 1000);

    const fileAudioSnapshot = await db
      .collection("fileAudioLinks")
      .where("clientId", "==", clientDoc.id)
      .get();
    const audioByFilePath = new Map();
    fileAudioSnapshot.docs.forEach(doc => {
      const link = doc.data() || {};
      if (!link.filePath) return;
      if (!audioByFilePath.has(link.filePath)) {
        audioByFilePath.set(link.filePath, []);
      }
      audioByFilePath.get(link.filePath).push(link);
    });

    const portalFiles = [];
    for (const file of finalFiles) {
      try {
        if (file.name.endsWith("/.keep")) {
          continue;
        }
        if (scopedFilePath && file.name !== scopedFilePath && !(file.name.split("/").pop() === scopedFilePath.split("/").pop())) {
          continue;
        }
        const [url] = await file.getSignedUrl({
          action: "read",
          expires
        });
        const relativePath = file.name.replace(prefix, "");
        const parts = relativePath.split("/");
        const audioLinks = audioByFilePath.get(file.name) || [];
        const audios = [];
        for (const link of audioLinks) {
          try {
            if (!link.audioPath) continue;
            const audioFile = bucket.file(link.audioPath);
            const [audioUrl] = await audioFile.getSignedUrl({
              action: "read",
              expires
            });
            audios.push({
              name: link.audioName || link.audioPath.split("/").pop() || "Audio",
              path: link.audioPath.replace(prefix, ""),
              url: audioUrl
            });
          } catch (error) {
            console.warn("Unable to sign attached audio", error);
          }
        }
        portalFiles.push({
          name: parts.pop() || relativePath,
          folder: file.name.startsWith("library/") ? "Library" : (parts.join("/") || "Files"),
          path: relativePath,
          url,
          audios
        });
      } catch (error) {
        console.warn("Unable to sign portal file", file.name, error);
      }
    }

    portalFiles.sort((a, b) => a.path.localeCompare(b.path));

    return res.status(200).json({
      success: true,
      client: {
        fullName: clientName
      },
      files: portalFiles
    });
  } catch (error) {
    console.error("Client portal error", error);
    return res.status(500).json({success: false, error: "Unable to load portal"});
  }
};

exports.clientPortal = functions.https.onRequest(clientPortalHandler);
exports.clientPortalV2 = functions.https.onRequest(clientPortalHandler);
exports.astroApiProxy = functions.https.onRequest(astroApiProxyHandler);
