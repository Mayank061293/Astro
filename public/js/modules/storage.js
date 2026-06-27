const standardClientFolders = ["Accounts", "Audio", "Horoscope", "MatchMaking", "Media"];

function normalizeStorageClientFolderName(name){
return (name || "")
.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ")
.replace(/\s+/g, " ")
.trim();
}

async function resolveClientStorageFolderName(clientName){
const rawName = String(clientName || "").trim();
const normalizedName = normalizeStorageClientFolderName(rawName);
const candidates = Array.from(new Set([rawName, normalizedName].filter(Boolean)));

for(const candidate of candidates){
  try{
    const result = await storage.ref("clients/" + candidate).listAll();
    if(result.prefixes.length || result.items.length){
      return candidate;
    }
  }catch(error){
    // Try next candidate.
  }
}

return normalizedName || rawName;
}

function withStorageTimeout(promise, message = "Storage load timed out", timeoutMs = 12000){
return Promise.race([
promise,
new Promise((_, reject) => {
setTimeout(() => reject(new Error(message)), timeoutMs);
})
]);
}

function escapeStorageHtml(value){
return String(value || "")
.replace(/&/g, "&amp;")
.replace(/</g, "&lt;")
.replace(/>/g, "&gt;")
.replace(/"/g, "&quot;")
.replace(/'/g, "&#39;");
}

async function countFilesRecursive(ref){
const result = await ref.listAll();
let total = result.items.length;
for(const prefix of result.prefixes){
total += await countFilesRecursive(prefix);
}
return total;
}

function renderBasicStorageEntries(result){
let list=document.getElementById("filesList");
if(!list) return;
const visibleItems = result.items
.filter(file=> file.name !== ".keep")
.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
const sortedFolders = [...result.prefixes]
.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

list.innerHTML="";

if(sortedFolders.length===0 && visibleItems.length===0){
list.innerHTML="<p>No files found</p>";
return;
}

sortedFolders.forEach(folder=>{
list.innerHTML += `
<div class="file-item file-folder-item" onclick="loadSubFolder('${folder.fullPath}')">
<span>📁 ${folder.name}</span>
</div>
`;
});

Promise.all(visibleItems.map(async file=>{
const url = await file.getDownloadURL();
const encodedPath = encodeURIComponent(file.fullPath);
const encodedUrl = encodeURIComponent(url);
return `
<div class="file-item">
<a href="${url}" target="_blank">${file.name}</a>
<div class="file-action-group">
<button type="button" onclick="shareSingleFileWhatsApp('${encodedPath}', '${encodedUrl}')">WhatsApp</button>
<button type="button" onclick="shareSingleFileEmail('${encodedPath}', '${encodedUrl}')">Email</button>
<button type="button" onclick="renameStorageEntry('${encodedPath}')">Edit Name</button>
<button type="button" onclick="moveStorageEntry('${encodedPath}')">Move</button>
<button type="button" onclick="deleteFile('${file.fullPath}')" style="background:#ef4444;color:white;">Delete</button>
</div>
</div>
`;
})).then(fileRows => {
list.innerHTML += fileRows.join("");
});
}

function renderActiveStorageEntries(result){
if(typeof renderStorageEntries === "function"){
renderStorageEntries(result);
return;
}
renderBasicStorageEntries(result);
}

function renderFolderPathBar(path){
const bar = document.getElementById("folderPathBar");
if(!bar) return;

if(!path){
bar.classList.add("hidden");
bar.innerHTML = "";
return;
}

const parts = path.split("/");
const rootIndex = parts.indexOf("clients");
const visibleParts = rootIndex >= 0 ? parts.slice(rootIndex + 2) : parts;

let currentPath = rootIndex >= 0 ? parts.slice(0, rootIndex + 2).join("/") : "";
const crumbs = visibleParts.map((part, index)=>{
currentPath = currentPath ? currentPath + "/" + part : part;
const escapedPath = escapeStorageHtml(currentPath);
const escapedPart = escapeStorageHtml(part);
const isLast = index === visibleParts.length - 1;
if(isLast){
return `<span class="folder-crumb current">${escapedPart}</span>`;
}
return `<button type="button" class="folder-crumb" onclick="openStorageFolderPath('${escapedPath}', '${escapedPart}', currentClientName, true)">${escapedPart}</button>`;
});

const parentPath = parts.length > 3 ? parts.slice(0, -1).join("/") : "";
const backButton = parentPath
? `<button type="button" class="folder-back-btn" onclick="openStorageFolderPath('${escapeStorageHtml(parentPath)}', '${escapeStorageHtml(parts[parts.length - 2] || "")}', currentClientName, true)">Back</button>`
: "";

bar.classList.remove("hidden");
bar.innerHTML = `${backButton}${crumbs.join('<span class="folder-crumb-sep">/</span>')}`;
}

function getCleanStorageFolderName(name){
return String(name || "")
.trim()
.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ")
.replace(/\s+/g, " ")
.replace(/^\/+|\/+$/g, "");
}

async function getCurrentStorageFolderPath(){
if(currentSubFolder){
return currentSubFolder;
}

if(!currentClientName){
return "";
}

const resolvedClientFolderName = await resolveClientStorageFolderName(currentClientName);
const selectedFolder = document.getElementById("folderSelect")?.value || "";
return selectedFolder
? `clients/${resolvedClientFolderName}/${selectedFolder}`
: `clients/${resolvedClientFolderName}`;
}

async function createClientFolder(){
if(!currentClientId || !currentClientName){
alert("Pehle client select kijiye.");
return;
}

const folderName = getCleanStorageFolderName(prompt("New folder name enter kijiye") || "");
if(!folderName){
return;
}

try{
const parentPath = await getCurrentStorageFolderPath();
if(!parentPath){
alert("Folder path resolve nahi ho pa raha.");
return;
}

const newFolderPath = `${parentPath}/${folderName}`;
await storage.ref(`${newFolderPath}/.keep`).put(
new Blob(["folder"], { type:"text/plain" }),
{ contentType:"text/plain" }
);

await logAuditEvent("folder.created", {
clientId:currentClientId,
clientName:currentClientName,
targetType:"storageFolder",
targetPath:newFolderPath,
metadata:{ folderName, parentPath }
});

alert("Folder created successfully");
openStorageFolderPath(newFolderPath, folderName, currentClientName, true);
loadClientFolderButtons(currentClientName);
if(typeof buildClientFolderTree === "function"){
buildClientFolderTree(currentClientName);
}
if(typeof loadSharePortalControls === "function"){
loadSharePortalControls(currentClientName);
}
}catch(error){
console.error("Unable to create client folder", error);
alert("Folder create nahi ho pa raha: " + (error.message || error.code || "Unknown error"));
}
}

async function loadClientFolderButtons(clientName){
const mainButtons = document.getElementById("mainFolderButtons");
if(!mainButtons) return;
const viewToken = currentStorageViewToken;

try{
const resolvedClientFolderName = await resolveClientStorageFolderName(clientName);
const rootRef = storage.ref("clients/" + resolvedClientFolderName);
const rootResult = await rootRef.listAll();

if(viewToken !== currentStorageViewToken || clientName !== currentClientName){
return;
}

const rootFolders = rootResult.prefixes
.map(folder=>({ name: folder.name, fullPath: folder.fullPath }))
.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

mainButtons.innerHTML = rootFolders.map(folder=>`
<button type="button" onclick="openStorageFolderPath('${escapeStorageHtml(folder.fullPath)}', '${escapeStorageHtml(folder.name)}', '${escapeStorageHtml(clientName)}', true)">
${escapeStorageHtml(folder.name)}
</button>
`).join("");
refreshMatchMakingSubFolders(clientName);
}catch(error){
console.error("Unable to load client folder buttons", error);
}
}

async function loadClientStorageSummary(clientName){
const summaryBox = document.getElementById("clientStorageSummary");
const viewToken = currentStorageViewToken;
if(summaryBox){
summaryBox.innerHTML = `
<div class="storage-summary-card">
<strong>Checking storage...</strong>
<span>Portal folders verify kiye ja rahe hain.</span>
</div>
`;
}

try{
const resolvedClientFolderName = await resolveClientStorageFolderName(clientName);
const rootRef = storage.ref("clients/" + resolvedClientFolderName);
const rootResult = await rootRef.listAll();

if(viewToken !== currentStorageViewToken || clientName !== currentClientName){
return;
}

if(rootResult.prefixes.length===0 && rootResult.items.length===0){
if(summaryBox){
summaryBox.innerHTML = `
<div class="storage-summary-card empty">
<strong>No storage folders found</strong>
<span>Is client ke naam ke niche abhi koi uploaded folder nahi mila.</span>
</div>
`;
}
return;
}

const folderSummaries = await Promise.all(
rootResult.prefixes.map(async folderRef=>{
const totalFiles = await countFilesRecursive(folderRef);
return {
name: folderRef.name,
fullPath: folderRef.fullPath,
totalFiles
};
})
);

folderSummaries.sort((a,b)=> a.name.localeCompare(b.name));

if(viewToken !== currentStorageViewToken || clientName !== currentClientName){
return;
}

if(summaryBox){
summaryBox.innerHTML = folderSummaries.map(folder=>`
<button type="button" class="storage-summary-card ${folder.totalFiles ? "ready" : "empty"}"
onclick="openStorageFolderPath('${escapeStorageHtml(folder.fullPath)}', '${escapeStorageHtml(folder.name)}')">
<strong>${escapeStorageHtml(folder.name)}</strong>
<span>${folder.totalFiles} file${folder.totalFiles===1 ? "" : "s"}</span>
</button>
`).join("");
}

}catch(error){
console.error("Unable to load client storage summary", error);
if(summaryBox){
summaryBox.innerHTML = `
<div class="storage-summary-card empty">
<strong>Storage summary unavailable</strong>
<span>Client folders abhi verify nahi ho pa rahe.</span>
</div>
`;
}
}
}

function openStorageFolderPath(path, folderName, expectedClientName, preserveSubFolder){
currentSubFolder = preserveSubFolder ? path : null;
toggleMatchMakingUI(folderName || "");
const folderSelect = document.getElementById("folderSelect");
if(folderSelect && standardClientFolders.includes(folderName || "")){
folderSelect.value = folderName;
}
const activeClientName = expectedClientName || currentClientName;
const viewToken = currentStorageViewToken;

let list=document.getElementById("filesList");
if(list){
list.innerHTML="Loading...";
}
renderFolderPathBar(path);

withStorageTimeout(storage.ref(path).listAll(), "Folder load me zyada time lag raha hai. Dobara open kijiye.").then(result=>{
if(viewToken !== currentStorageViewToken || activeClientName !== currentClientName){
return;
}
renderActiveStorageEntries(result);
}).catch(err=>{
if(viewToken !== currentStorageViewToken || activeClientName !== currentClientName){
return;
}
if(list){
list.innerHTML="Folder empty or not found";
}
console.error(err);
});
}

async function loadFolder(folderName){

toggleMatchMakingUI(folderName);

if(!currentClientId) return;
const activeClientId = currentClientId;
const activeViewToken = currentStorageViewToken;

let list=document.getElementById("filesList");
if(list){
list.innerHTML="Loading...";
}

try{
const doc = await db.collection("clients").doc(activeClientId).get();
if(activeClientId !== currentClientId || activeViewToken !== currentStorageViewToken){
return;
}
if(!doc.exists){
if(list) list.innerHTML = "Client not found";
return;
}

let data = doc.data() || {};
let clientName = typeof getClientStorageFolderName === "function"
? getClientStorageFolderName(data)
: (currentClientName || data.folderSafeName || data.legacyFullName || data.fullName || "");
currentClientName = clientName || currentClientName;
const resolvedClientFolderName = await resolveClientStorageFolderName(clientName);
let path = "clients/" + resolvedClientFolderName + "/" + folderName;

if(folderName === "MatchMaking"){
refreshMatchMakingSubFolders(clientName);
}

openStorageFolderPath(path, folderName, clientName);
}catch(error){
console.error("Unable to load folder", error);
if(list){
list.innerHTML = "Folder load nahi ho pa raha. Dobara try kijiye.";
}
}
}

function getClientUploadContentType(file){
return file.type || (
file.name.match(/\.pdf$/i) ? "application/pdf" :
file.name.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? `image/${(file.name.split(".").pop() || "jpeg").toLowerCase().replace("jpg","jpeg")}` :
file.name.match(/\.(mp3|wav|m4a|aac|ogg|webm)$/i) ? `audio/${(file.name.split(".").pop() || "mpeg").toLowerCase().replace("m4a","mp4")}` :
file.name.match(/\.(mp4|mov|webm|mkv)$/i) ? "video/mp4" :
file.name.match(/\.csv$/i) ? "text/csv" :
file.name.match(/\.xls$/i) ? "application/vnd.ms-excel" :
file.name.match(/\.xlsx$/i) ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" :
"application/octet-stream"
);
}

async function uploadSelectedClientFiles(files){

if(!currentClientId) return alert("Select Client First");

if(window.storageUploadInProgress){
return;
}

files=Array.from(files || []);
let folder=document.getElementById("folderSelect")?.value || "";

if(!files.length) return alert("Select file first");

window.storageUploadInProgress = true;

try{

const doc = await db.collection("clients").doc(currentClientId).get();

if(!doc.exists){
alert("Client not found");
return;
}

const clientData = doc.data() || {};
const clientName = clientData.fullName || currentClientName || "";
const storageClientFolderName = typeof getClientStorageFolderName === "function"
? getClientStorageFolderName(clientData)
: (clientData.folderSafeName || clientData.legacyFullName || clientData.fullName || currentClientName || "");
const resolvedClientFolderName = storageClientFolderName || await resolveClientStorageFolderName(clientName);
const selectedMatchSubFolder = document.getElementById("matchMakingSubFolderSelect")?.value?.trim() || "";

const uploadedPaths = [];
const uploadTasks = files.map(async file => {
let path;
const contentType = getClientUploadContentType(file);

if(currentSubFolder){
path = currentSubFolder + "/" + file.name;
}else if(folder === "MatchMaking" && selectedMatchSubFolder){
path = "clients/" + resolvedClientFolderName + "/MatchMaking/" + selectedMatchSubFolder + "/" + file.name;
}else{
path = "clients/" + resolvedClientFolderName + "/" + (folder || "Horoscope") + "/" + file.name;
}

await storage.ref(path).put(file, {
contentType,
customMetadata: {
uploadedAt: new Date().toISOString(),
clientId: String(currentClientId || ""),
clientName: String(clientName || ""),
folder: String(folder || currentSubFolder || "")
}
});
uploadedPaths.push(path);
try{
await logAuditEvent("file.uploaded", {
clientId:currentClientId,
clientName,
targetType:"storageFile",
targetPath:path,
metadata:{ fileName:file.name, folder, size:file.size, contentType }
});
}catch(auditError){
console.warn("Upload audit log skipped", auditError);
}
});
await Promise.all(uploadTasks);
alert(files.length > 1 ? "Files uploaded successfully" : "Uploaded Successfully");
document.getElementById("fileUpload").value = "";
if(currentSubFolder){
loadSubFolder(currentSubFolder);
}else{
loadFolder(folder);
}
loadClientFolderButtons(clientName);
loadClientStorageSummary(clientName);
loadSharePortalControls(clientName);

}catch(error){
console.error("Upload error", error);
alert("Upload nahi ho pa raha: " + (error.message || error.code || "Unknown error"));
}finally{
window.storageUploadInProgress = false;
}

}

async function uploadFile(){
return uploadSelectedClientFiles(document.getElementById("fileUpload")?.files || []);
}

function triggerClientFolderUpload(){
const input = document.createElement("input");
input.type = "file";
input.multiple = true;
input.style.position = "fixed";
input.style.left = "-9999px";
input.style.top = "-9999px";
input.onchange = () => {
uploadSelectedClientFiles(input.files || []).finally(() => input.remove());
};
document.body.appendChild(input);
if(typeof input.showPicker === "function"){
try{
input.showPicker();
return;
}catch(error){
console.warn("showPicker failed, falling back to click()", error);
}
}
input.click();
}

/* ================= SHARE PORTAL ================= */

async function listAllFolderPrefixes(ref, bucket = []){
const result = await ref.listAll();
for(const prefix of result.prefixes){
bucket.push(prefix);
await listAllFolderPrefixes(prefix, bucket);
}
return bucket;
}

async function listAllFilesRecursive(ref, bucket = []){
const result = await ref.listAll();
bucket.push(...result.items.filter(item => item.name !== ".keep"));
for(const prefix of result.prefixes){
await listAllFilesRecursive(prefix, bucket);
}
return bucket;
}

async function loadSharePortalControls(clientName = currentClientName){
const folderSelect = document.getElementById("shareFolderSelect");
const fileSelect = document.getElementById("shareFileSelect");
if(!folderSelect || !fileSelect || !clientName) return;

const resolvedClientFolderName = await resolveClientStorageFolderName(clientName);
const rootPath = `clients/${resolvedClientFolderName}`;
folderSelect.innerHTML = `<option value="">Entire Client Portal</option>`;
fileSelect.innerHTML = `<option value="">Whole selected folder</option>`;

try{
const folders = await listAllFolderPrefixes(storage.ref(rootPath), []);
folders
.sort((a, b) => a.fullPath.localeCompare(b.fullPath))
.forEach(folder => {
const relativePath = folder.fullPath.replace(rootPath + "/", "");
folderSelect.innerHTML += `<option value="${escapeStorageHtml(folder.fullPath)}">${escapeStorageHtml(formatShareRelativePath(relativePath, true))}</option>`;
});

await updateShareFileOptions();
}catch(error){
console.error("Unable to load share portal controls", error);
fileSelect.innerHTML = `<option value="">Unable to load files</option>`;
}
}

async function updateShareFileOptions(){
const folderSelect = document.getElementById("shareFolderSelect");
const fileSelect = document.getElementById("shareFileSelect");
if(!fileSelect || !currentClientName) return;

const resolvedClientFolderName = await resolveClientStorageFolderName(currentClientName);
const folderPath = folderSelect?.value || `clients/${resolvedClientFolderName}`;
fileSelect.innerHTML = `<option value="">Whole selected folder</option>`;

try{
const files = await listAllFilesRecursive(storage.ref(folderPath), []);
files
.sort((a, b) => a.fullPath.localeCompare(b.fullPath))
.forEach(file => {
const relativePath = file.fullPath.replace(`clients/${resolvedClientFolderName}/`, "");
fileSelect.innerHTML += `<option value="${escapeStorageHtml(file.fullPath)}">${escapeStorageHtml(formatShareRelativePath(relativePath, false))}</option>`;
});
}catch(error){
console.error("Unable to load share files", error);
fileSelect.innerHTML = `<option value="">Unable to load files</option>`;
}
updateShareSelectionSummary();
}

function formatShareRelativePath(relativePath, isFolder){
const parts = String(relativePath || "").split("/").filter(Boolean);
if(!parts.length){
return isFolder ? "Entire Client Portal" : "Whole selected folder";
}

return parts.map((part, index) => {
const prefix = index === parts.length - 1
? (isFolder ? "Folder" : "File")
: "Folder";
return `${"  ".repeat(index)}${index ? "-> " : ""}${prefix}: ${part}`;
}).join(" / ");
}

function updateShareSelectionSummary(){
const summary = document.getElementById("shareSelectionSummary");
if(!summary) return;

const folderValue = document.getElementById("shareFolderSelect")?.value || "";
const fileValue = document.getElementById("shareFileSelect")?.value || "";

if(fileValue){
summary.textContent = `Selected file share: ${fileValue.replace(`clients/${currentClientName}/`, "")}`;
return;
}

if(folderValue){
summary.textContent = `Selected folder share: ${folderValue.replace(`clients/${currentClientName}/`, "")}`;
return;
}

summary.textContent = "Whole client portal share hoga.";
}

function normalizeWhatsAppPhone(phone){
return String(phone || "").replace(/[^\d]/g, "");
}

function openUploadSharePopup(){
const existing = document.getElementById("uploadSharePopup");
if(existing){
existing.remove();
return;
}
const popup = document.createElement("div");
popup.id = "uploadSharePopup";
popup.className = "file-share-popover upload-share-popover";
popup.innerHTML = `
<div class="file-share-popover-box">
<strong>Share Client Portal</strong>
<button type="button" onclick="shareWhatsApp(); closeUploadSharePopup();">WhatsApp</button>
<button type="button" onclick="shareEmail(); closeUploadSharePopup();">Email</button>
<button type="button" onclick="closeUploadSharePopup()">Cancel</button>
</div>
`;
document.body.appendChild(popup);
}

function closeUploadSharePopup(){
document.getElementById("uploadSharePopup")?.remove();
}

function buildClientPortalLink(token, fileName = ""){
if(fileName){
const safeName = encodeURIComponent(String(fileName).replace(/\s+/g, "-"));
return `${window.location.origin}/share/${safeName}?token=${encodeURIComponent(token)}`;
}
return `${window.location.origin}/client.html?token=${encodeURIComponent(token)}`;
}

async function buildPortalSelectionMessage(data, folderPath = "", filePath = ""){
const token = generateToken();
const filePaths = filePath ? [filePath] : [];
const shareScope = {
folderPath: folderPath || "",
filePath: filePath || "",
filePaths,
createdAt: firebase.firestore.FieldValue.serverTimestamp()
};
await db.collection("clients").doc(currentClientId).set({
accessToken: token,
portalShareScope: shareScope
}, { merge: true });
try{
await db.collection("portalLinks").doc(token).set({
token,
clientId: currentClientId,
clientName: data.fullName || currentClientName || "",
status: "active",
folderPath: shareScope.folderPath,
filePath: shareScope.filePath,
filePaths,
createdAt: firebase.firestore.FieldValue.serverTimestamp()
});
}catch(error){
console.warn("Portal link backup record failed; client token fallback will be used.", error);
}
try{
await logAuditEvent("client.portal_link.created", {
clientId:currentClientId,
clientName:data.fullName || currentClientName,
targetType:"clientPortal",
targetPath:filePath || folderPath || "entire-client-portal",
metadata:{ scope:filePath ? "file" : (folderPath ? "folder" : "client") }
});
}catch(auditError){
console.warn("Portal share audit skipped", auditError);
}

const storageRootName = data.folderSafeName || data.legacyFullName || data.fullName || currentClientName || "";
const relativeFolder = folderPath ? folderPath.replace(`clients/${storageRootName}/`, "") : "";
const relativeFile = filePath ? filePath.replace(`clients/${storageRootName}/`, "") : "";
const fileName = relativeFile.split("/").pop() || "";
const link = buildClientPortalLink(token, fileName);
const firstName = String(data.fullName || "").trim().split(/\s+/)[0] || "Ji";
const fileLine = relativeFile ? `File: ${fileName}\n` : "";
const introLine = relativeFile
? "Please open your astrology file below:\n" + fileLine + "\n"
: relativeFolder
? "Please open the client portal link below. Requested folder: " + relativeFolder + "\n\n"
: "Please visit the client portal link below to view your astrology files:\n\n";

return {
link,
message:
"Namaskar " + firstName + " Ji,\n\n" +
introLine +
link + "\n\n" +
"Thank You."
};
}

function legacyShareWhatsApp(){

  if(!currentClientId){
    alert("Please select client first");
    return;
  }

  console.log("Using Client ID:", currentClientId);

  db.collection("clients").doc(currentClientId).get().then(doc=>{

    if(!doc.exists){
      alert("Client document not found in Firestore");
      return;
    }

    const data = doc.data();
    const token = generateToken();

    console.log("Generated Token:", token);

    db.collection("clients").doc(currentClientId).set({
      accessToken: token
    }, { merge: true }).then(()=>{

      const link = window.location.origin + "/client.html?token=" + token;
      const firstName = String(data.fullName || "").trim().split(/\s+/)[0] || "Ji";

      const message =
        "Namaskar " + firstName + " Ji,\n\n" +
        "Please visit the link below to download your astrology files:\n\n" +
        link + "\n\n" +
        "Thank You 🙏";

      const phone = (data.phones && data.phones[0]) ? data.phones[0] : "";

      if(!phone){
        alert("Client phone number not found.");
        return;
      }

      window.open(
        "https://wa.me/" + phone + "?text=" + encodeURIComponent(message),
        "_blank"
      );

}).catch(error=>{
      console.error("Token Save Error:", error);
    });

  }).catch(error=>{
    console.error("Client Fetch Error:", error);
  });

}

async function refreshMatchMakingSubFolders(clientName = currentClientName){
const select = document.getElementById("matchMakingSubFolderSelect");
if(!select || !clientName) return;

select.innerHTML = `<option value="">MatchMaking Root Folder</option>`;

try{
const resolvedClientFolderName = await resolveClientStorageFolderName(clientName);
const result = await storage.ref("clients/" + resolvedClientFolderName + "/MatchMaking").listAll();
result.prefixes
.map(folder => folder.name)
.sort((a, b) => a.localeCompare(b))
.forEach(folderName =>{
  select.innerHTML += `<option value="${escapeStorageHtml(folderName)}">${escapeStorageHtml(folderName)}</option>`;
});
}catch(error){
console.error("Unable to load MatchMaking subfolders", error);
}
}

function handleUploadFolderChange(){
const folder = document.getElementById("folderSelect")?.value || "";
toggleMatchMakingUI(folder);
if(folder === "MatchMaking"){
refreshMatchMakingSubFolders();
}
}


function legacyShareEmail(){

  if(!currentClientId){
    alert("Please select client first");
    return;
  }

  db.collection("clients").doc(currentClientId).get().then(doc=>{

    if(!doc.exists){
      alert("Client document not found in Firestore");
      return;
    }

    const data = doc.data();
    const token = generateToken();

    db.collection("clients").doc(currentClientId).set({
      accessToken: token
    }, { merge: true }).then(()=>{

      const link = window.location.origin + "/client.html?token=" + token;

      const subject = "Your Astrology Files";

      const body =
        "Hello " + data.fullName + ",\n\n" +
        "Please visit the link below to download your astrology files:\n\n" +
        link + "\n\n" +
        "Thank You.";

      const email = data.email || "";

      if(!email){
        alert("Client email not found.");
        return;
      }

      window.location.href =
        "mailto:" + email +
        "?subject=" + encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(body);

    }).catch(error=>{
      console.error("Token Save Error:", error);
    });

  }).catch(error=>{
    console.error("Client Fetch Error:", error);
  });

}

async function shareWhatsApp(){

if(!currentClientId){
alert("Please select client first");
return;
}

try{
const doc = await db.collection("clients").doc(currentClientId).get();

if(!doc.exists){
alert("Client document not found in Firestore");
return;
}

const data = doc.data();
const phone = (data.phones && data.phones[0]) ? data.phones[0] : "";

if(!phone){
alert("Client phone number not found.");
return;
}

const selectedFilePath = document.getElementById("shareFileSelect")?.value || "";
if(selectedFilePath){
const fileUrl = await storage.ref(selectedFilePath).getDownloadURL();
const fileName = selectedFilePath.split("/").pop() || "file";
const phoneNumber = normalizeWhatsAppPhone(phone);
window.open(`https://wa.me/${phoneNumber}?text=${encodeURIComponent(`Namaskar ${String(data.fullName || "").trim().split(/\s+/)[0] || "Ji"} Ji,\n\nFile: ${fileName}\n${fileUrl}\n\nThank You.`)}`, "_blank");
return;
}

const selectedFolderPath = document.getElementById("shareFolderSelect")?.value || "";
const portalData = await buildPortalSelectionMessage(data, selectedFolderPath);

window.open(
"https://wa.me/" + normalizeWhatsAppPhone(phone) + "?text=" + encodeURIComponent(portalData.message),
"_blank"
);
}catch(error){
console.error("Share WhatsApp error:", error);
alert("WhatsApp share nahi ho pa raha.");
}

}

async function shareEmail(){

if(!currentClientId){
alert("Please select client first");
return;
}

try{
const doc = await db.collection("clients").doc(currentClientId).get();

if(!doc.exists){
alert("Client document not found in Firestore");
return;
}

const data = doc.data();
const email = data.email || "";

if(!email){
alert("Client email not found.");
return;
}

const selectedFilePath = document.getElementById("shareFileSelect")?.value || "";
if(selectedFilePath){
const fileUrl = await storage.ref(selectedFilePath).getDownloadURL();
const fileName = selectedFilePath.split("/").pop() || "file";
window.location.href =
"mailto:" + email +
"?subject=" + encodeURIComponent(`Your astrology file: ${fileName}`) +
"&body=" + encodeURIComponent(`Namaskar ${String(data.fullName || "").trim().split(/\s+/)[0] || "Ji"} Ji,\n\nFile: ${fileName}\n${fileUrl}\n\nThank You.`);
return;
}

const selectedFolderPath = document.getElementById("shareFolderSelect")?.value || "";
const portalData = await buildPortalSelectionMessage(data, selectedFolderPath);

window.location.href =
"mailto:" + email +
"?subject=" + encodeURIComponent("Your Astrology Files") +
"&body=" + encodeURIComponent(portalData.message);
}catch(error){
console.error("Share Email Error:", error);
alert("Email share nahi ho pa raha.");
}

}


/* ================= TOKEN GENERATOR ================= */

function generateToken(length = 40) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let token = "";
  for (let i = 0; i < length; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}



