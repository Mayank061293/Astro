const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");

const PROJECT_ID = "astrology-automation";
const DEFAULT_PREFIXES = ["clients/", "reports/", "registration-requests/"];

function timestamp(){
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

function initAdmin(){
  if(admin.apps.length){
    return;
  }

  if(process.env.GOOGLE_APPLICATION_CREDENTIALS){
    admin.initializeApp({ projectId:PROJECT_ID });
    return;
  }

  const fallbackKey = path.join(__dirname, "service-account.json");
  if(fs.existsSync(fallbackKey)){
    const serviceAccount = require(fallbackKey);
    admin.initializeApp({
      credential:admin.credential.cert(serviceAccount),
      projectId:PROJECT_ID,
      storageBucket:"astrology-automation.firebasestorage.app"
    });
    return;
  }

  throw new Error(
    "Storage inventory backup needs credentials. Set GOOGLE_APPLICATION_CREDENTIALS or place scripts/service-account.json."
  );
}

async function listFilesForPrefix(bucket, prefix){
  const [files] = await bucket.getFiles({ prefix });
  return files
    .filter(file => !file.name.endsWith("/"))
    .map(file => {
      const metadata = file.metadata || {};
      return {
        name:file.name,
        bucket:file.bucket.name,
        size:Number(metadata.size || 0),
        contentType:metadata.contentType || "",
        md5Hash:metadata.md5Hash || "",
        crc32c:metadata.crc32c || "",
        generation:metadata.generation || "",
        updated:metadata.updated || "",
        timeCreated:metadata.timeCreated || "",
        customMetadata:metadata.metadata || {}
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function main(){
  initAdmin();
  const bucket = admin.storage().bucket();
  const outputDir = path.join(__dirname, "backups", `storage-inventory-${timestamp()}`);
  fs.mkdirSync(outputDir, { recursive:true });

  const prefixes = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_PREFIXES;
  const manifest = {
    projectId:PROJECT_ID,
    bucket:bucket.name,
    createdAt:new Date().toISOString(),
    note:"Metadata inventory only. File bytes are not downloaded.",
    prefixes:[]
  };

  for(const rawPrefix of prefixes){
    const prefix = rawPrefix.endsWith("/") ? rawPrefix : `${rawPrefix}/`;
    console.log(`Scanning ${prefix}...`);
    const files = await listFilesForPrefix(bucket, prefix);
    const safeName = prefix.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "root";
    const fileName = `${safeName}.json`;
    fs.writeFileSync(path.join(outputDir, fileName), JSON.stringify(files, null, 2), "utf8");
    manifest.prefixes.push({
      prefix,
      count:files.length,
      totalBytes:files.reduce((sum, file) => sum + file.size, 0),
      file:fileName
    });
  }

  fs.writeFileSync(path.join(outputDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
  console.log(`\nStorage inventory complete: ${outputDir}`);
  console.table(manifest.prefixes.map(item => ({
    prefix:item.prefix,
    files:item.count,
    mb:(item.totalBytes / 1024 / 1024).toFixed(2)
  })));
}

main().catch(error => {
  console.error("Storage inventory failed:", error.message || error);
  process.exit(1);
});
