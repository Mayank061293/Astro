const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");

const PROJECT_ID = "astrology-automation";
const DEFAULT_COLLECTIONS = [
  "clients",
  "tasks",
  "invoices",
  "paymentRequests",
  "auditLogs",
  "fileAudioLinks",
  "matchMakingReports",
  "registrationRequests",
  "notifications",
  "adminUsers"
];

function timestamp(){
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

function serializeValue(value){
  if(value === null || value === undefined){
    return value;
  }
  if(value instanceof admin.firestore.Timestamp){
    return { __type:"timestamp", value:value.toDate().toISOString() };
  }
  if(value instanceof admin.firestore.GeoPoint){
    return { __type:"geopoint", latitude:value.latitude, longitude:value.longitude };
  }
  if(value instanceof admin.firestore.DocumentReference){
    return { __type:"reference", path:value.path };
  }
  if(Array.isArray(value)){
    return value.map(serializeValue);
  }
  if(typeof value === "object"){
    return Object.fromEntries(Object.entries(value).map(([key, nested]) => [key, serializeValue(nested)]));
  }
  return value;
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
      projectId:PROJECT_ID
    });
    return;
  }

  throw new Error(
    "Firestore backup needs credentials. Set GOOGLE_APPLICATION_CREDENTIALS or place scripts/service-account.json."
  );
}

async function exportCollection(db, collectionName, outputDir){
  const snapshot = await db.collection(collectionName).get();
  const docs = snapshot.docs.map(doc => ({
    id:doc.id,
    path:doc.ref.path,
    data:serializeValue(doc.data())
  }));

  const outputPath = path.join(outputDir, `${collectionName}.json`);
  fs.writeFileSync(outputPath, JSON.stringify(docs, null, 2), "utf8");
  return { collection:collectionName, count:docs.length, file:outputPath };
}

async function main(){
  initAdmin();
  const db = admin.firestore();
  const rootBackupDir = path.join(__dirname, "backups", `firestore-${timestamp()}`);
  fs.mkdirSync(rootBackupDir, { recursive:true });

  const collections = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_COLLECTIONS;
  const manifest = {
    projectId:PROJECT_ID,
    createdAt:new Date().toISOString(),
    collections:[]
  };

  for(const collectionName of collections){
    console.log(`Exporting ${collectionName}...`);
    const result = await exportCollection(db, collectionName, rootBackupDir);
    manifest.collections.push({
      collection:result.collection,
      count:result.count,
      file:path.basename(result.file)
    });
  }

  fs.writeFileSync(path.join(rootBackupDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
  console.log(`\nBackup complete: ${rootBackupDir}`);
  console.table(manifest.collections.map(item => ({
    collection:item.collection,
    docs:item.count
  })));
}

main().catch(error => {
  console.error("Backup failed:", error.message || error);
  process.exit(1);
});
