function deleteClient(clientId){

  if(!requirePermission("clients:delete", "Sirf owner client delete kar sakta hai.")){
    return;
  }

  if(!confirm("Are you sure you want to permanently delete this client?")){
    return;
  }

  db.collection("clients").doc(clientId).get().then(doc=>{

    if(!doc.exists){
      alert("Client not found.");
      return;
    }

    const data = doc.data();
    const clientName = data.fullName;

    const folders = ["Horoscope","MatchMaking","Accounts","Media","Audio"];

    let deletePromises = [];

    folders.forEach(folder=>{
      const folderRef = storage.ref("clients/" + clientName + "/" + folder);

      deletePromises.push(
        folderRef.listAll().then(res=>{
          return Promise.all(
            res.items.map(file => file.delete())
          );
        }).catch(()=>{})
      );
    });

    Promise.all(deletePromises).then(()=>{
      return db.collection("clients").doc(clientId).delete();
    }).then(()=>{
      logAuditEvent("client.deleted", {
        clientId,
        clientName,
        targetType:"client",
        targetPath:`clients/${clientId}`
      });
      invalidateClientsCache();

      alert("Client deleted successfully.");

      document.getElementById("clientDetails").innerHTML = "";
      document.getElementById("folderSection").classList.add("hidden");

      loadDashboard(true);

    }).catch(error=>{
      console.error("Delete Error:", error);
      alert("Error deleting client.");
    });

  });

}

// ================= REGISTRATION FILTER =================

async function loadRegistration(type) {

  const now = new Date();
  let startDate = null;
  let endDate = now;

  if (type === "7days") {
    startDate = new Date();
    startDate.setDate(now.getDate() - 7);
  }

  if (type === "month") {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  if (type === "year") {
    startDate = new Date(now.getFullYear(), 0, 1);
  }

  if (type === "custom") {
    const start = document.getElementById("regStartDate").value;
    const end = document.getElementById("regEndDate").value;

    if (!start || !end) {
      alert("Please select both dates");
      return;
    }

    startDate = new Date(start);
    endDate = new Date(end);
  }

  const clients = await getAllClientsCached();

  const tbody = document.querySelector("#registrationTable tbody");
  tbody.innerHTML = "";

  clients.forEach(d => {

    if(!d.createdAt) return;

    const created = parseAppDate(d.createdAt);
    if(!created) return;

    if(startDate && (created < startDate || created > endDate)) return;

    const birthdayDate = parseAppDate(d.birthday);
    const dob = birthdayDate ? birthdayDate.toLocaleDateString() : "";

    const row = `
    <tr>
      <td>${d.fullName || ""}</td>
      <td>${d.phones?.[0] || ""}</td>
      <td>${d.phones?.[1] || ""}</td>
      <td>${d.email || ""}</td>
      <td>${d.city || ""}</td>
      <td>${d.state || ""}</td>
      <td>${d.country || ""}</td>
      <td>${d.birthCity || ""}</td>
      <td>${d.birthState || ""}</td>
      <td>${d.birthCountry || ""}</td>
      <td>${dob}</td>
      <td>${d.timeOfBirth || ""}</td>
      <td>${d.rectification ? "Yes" : "No"}</td>
      <td>${d.service || ""}</td>
      <td>${d.relativeName || ""}</td>
      <td>${d.relation || ""}</td>
      <td>${d.relativePhone || ""}</td>
      <td>${d.notes || ""}</td>
      <td>${created.toLocaleDateString()}</td>
    </tr>
    `;

    tbody.innerHTML += row;

  });

}

function updatePhoto(id){

let file=document.getElementById("photoUpload").files[0];

if(!file){
alert("Select photo first");
return;
}

db.collection("clients").doc(id).get().then(doc=>{

let clientName=doc.data().fullName;

let path="clients/"+clientName+"/Media/photo_"+Date.now();

storage.ref(path).put(file).then(snapshot=>{

snapshot.ref.getDownloadURL().then(url=>{

db.collection("clients").doc(id).update({
photoURL:url
}).then(()=>{
logAuditEvent("client.photo.updated", {
clientId:id,
clientName,
targetType:"storageFile",
targetPath:path
});
invalidateClientsCache();

alert("Photo updated");
loadClient(id);

});

});

});

});

}

function deletePhoto(id){

if(!confirm("Delete profile photo?")) return;

db.collection("clients").doc(id).update({
photoURL:""
}).then(()=>{
logAuditEvent("client.photo.deleted", {
clientId:id,
targetType:"client",
targetPath:`clients/${id}`
});
invalidateClientsCache();
alert("Photo deleted");
loadClient(id);
});

}
function addReading(id){

let count = parseInt(document.getElementById("newReadingCount").value);

if(!count){
alert("Enter reading count");
return;
}

db.collection("clients").doc(id).get().then(doc=>{

let current = doc.data().readings || 0;

let updated = current + count;

db.collection("clients").doc(id).update({
readings: updated
}).then(()=>{
logAuditEvent("client.reading.added", {
clientId:id,
targetType:"client",
targetPath:`clients/${id}`,
metadata:{ added:count, updated }
});
invalidateClientsCache();

document.getElementById("newReadingCount").value="";

loadClient(id);

});

});

}

function toggleMatchMakingUI(folderName){

let box=document.getElementById("matchMakingFolderCreator");
let select=document.getElementById("matchMakingSubFolderSelect");

if(folderName==="MatchMaking"){
box.style.display="block";
if(select){
select.style.display="inline-block";
}
}else{
box.style.display="none";
if(select){
select.style.display="none";
}
}

}



async function createMatchMakingFolder(){

if(!currentClientId){
alert("Select client first");
return;
}

let folderName=document.getElementById("newSubFolderName").value.trim();

if(!folderName){
alert("Enter folder name");
return;
}

const cleanFolderName = folderName
.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ")
.replace(/\s+/g, " ")
.trim();

if(!cleanFolderName){
alert("Enter a valid folder name");
return;
}

try{

const doc = await db.collection("clients").doc(currentClientId).get();

if(!doc.exists){
alert("Client not found");
return;
}

let clientName=doc.data().fullName;
const resolvedClientFolderName = typeof resolveClientStorageFolderName === "function"
? await resolveClientStorageFolderName(clientName)
: clientName;

let path="clients/"+resolvedClientFolderName+"/MatchMaking/"+cleanFolderName+"/.keep";

let blob=new Blob(["folder"], { type: "text/plain" });

await storage.ref(path).put(blob, { contentType: "text/plain" });
await logAuditEvent("folder.matchmaking.created", {
clientId:currentClientId,
clientName,
targetType:"storageFolder",
targetPath:path.replace(/\/\.keep$/, ""),
metadata:{ folderName:cleanFolderName }
});

alert("Folder created successfully");

document.getElementById("newSubFolderName").value="";

if(typeof refreshMatchMakingSubFolders === "function"){
refreshMatchMakingSubFolders(clientName);
}

loadFolder("MatchMaking");

}catch(error){
console.error("MatchMaking folder create error", error);
alert("Folder create nahi ho pa raha: " + (error.message || error.code || "Unknown error"));
}

}

function loadSubFolder(path){
const parts = path.split("/");
const folderName = parts[parts.length - 1] || "";
openStorageFolderPath(path, folderName, currentClientName, true);

}

function deleteFile(path){

if(!requirePermission("files:delete", "Sirf owner/admin file delete kar sakta hai.")){
return;
}

if(!confirm("Delete this file?")) return;

storage.ref(path).delete().then(()=>{
logAuditEvent("file.deleted", {
clientId:currentClientId,
clientName:currentClientName,
targetType:"storageFile",
targetPath:path
});

alert("File deleted");

if(currentSubFolder){
loadSubFolder(currentSubFolder);
}else{
let folder=document.getElementById("folderSelect").value;
loadFolder(folder);
}

});

}

async function renameStorageEntry(encodedPath){
const path = decodeURIComponent(encodedPath);
const oldName = path.split("/").pop() || "";
const newName = prompt("Enter new file name", oldName);

if(!newName || newName.trim() === "" || newName.trim() === oldName){
return;
}

const cleanName = newName.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim();
if(!cleanName){
alert("Enter a valid file name");
return;
}

try{
const oldRef = storage.ref(path);
const url = await oldRef.getDownloadURL();
const blob = await fetch(url).then(res => res.blob());
const parts = path.split("/");
parts[parts.length - 1] = cleanName;
const newPath = parts.join("/");
await storage.ref(newPath).put(blob);
await oldRef.delete();
await logAuditEvent("file.renamed", {
clientId:currentClientId,
clientName:currentClientName,
targetType:"storageFile",
targetPath:newPath,
metadata:{ oldPath:path, newPath }
});
alert("File renamed successfully");
refreshCurrentStorageView();
}catch(error){
console.error("Rename error", error);
alert("Unable to rename file");
}
}

function closeMoveFolderPicker(){
const modal = document.getElementById("moveFolderPickerModal");
if(modal){
modal.remove();
}
}

function openMoveFolderPicker(fileName, destinationFolders){
return new Promise(resolve => {
closeMoveFolderPicker();

const modal = document.createElement("div");
modal.id = "moveFolderPickerModal";
modal.className = "move-folder-modal";
modal.innerHTML = `
<div class="move-folder-box">
<div class="move-folder-head">
<div>
<span>Move File</span>
<h3>${escapeStorageHtml(fileName)}</h3>
</div>
<button type="button" class="move-folder-close" data-action="cancel">Close</button>
</div>
<div class="move-folder-list">
${destinationFolders.map((folder, index) => `
<button type="button" class="move-folder-option" data-index="${index}">
<span class="move-folder-icon">Folder</span>
<strong>${escapeStorageHtml(folder.name)}</strong>
</button>
`).join("")}
</div>
</div>
`;

let settled = false;
const finish = selectedFolder => {
if(settled) return;
settled = true;
document.removeEventListener("keydown", keyHandler);
closeMoveFolderPicker();
resolve(selectedFolder);
};

modal.addEventListener("click", event => {
if(event.target === modal || event.target?.dataset?.action === "cancel"){
finish(null);
return;
}

const option = event.target.closest(".move-folder-option");
if(!option) return;

const index = Number(option.dataset.index);
finish(destinationFolders[index] || null);
});

const keyHandler = event => {
if(event.key === "Escape"){
finish(null);
}
};
document.addEventListener("keydown", keyHandler);
document.body.appendChild(modal);
});
}

async function moveStorageEntry(encodedPath){
if(!requirePermission("files:write", "Is role me files move karna allowed nahi hai.")){
return;
}

const path = decodeURIComponent(encodedPath);
const fileName = path.split("/").pop() || "";

if(!currentClientName || !fileName){
alert("Select client first");
return;
}

try{
const resolvedClientFolderName = await getResolvedCurrentClientFolderName();
const rootPath = "clients/" + resolvedClientFolderName;
const rootRef = storage.ref(rootPath);
const folderRefs = await listAllFolderPrefixes(rootRef, []);
const destinationFolders = [
  ...standardClientFolders.map(name => ({ name, fullPath: rootPath + "/" + name })),
  ...folderRefs.map(ref => ({ name: ref.fullPath.replace(rootPath + "/", ""), fullPath: ref.fullPath }))
]
.filter((folder, index, list) => list.findIndex(item => item.fullPath === folder.fullPath) === index)
.filter(folder => folder.fullPath !== path.split("/").slice(0, -1).join("/"))
.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

if(!destinationFolders.length){
alert("Move ke liye koi dusra folder nahi mila.");
return;
}

const selectedFolder = await openMoveFolderPicker(fileName, destinationFolders);
if(!selectedFolder){
return;
}

const destinationPath = selectedFolder.fullPath + "/" + fileName;
const oldRef = storage.ref(path);
const url = await oldRef.getDownloadURL();
const blob = await fetch(url).then(res => res.blob());
await storage.ref(destinationPath).put(blob, {
  contentType: blob.type || "application/octet-stream",
  customMetadata: {
    movedFrom: path,
    movedAt: new Date().toISOString()
  }
});
await oldRef.delete();
const linkedAudio = await db.collection("fileAudioLinks")
.where("clientId", "==", currentClientId || "")
.where("filePath", "==", path)
.get();
await Promise.all(linkedAudio.docs.map(docSnap => docSnap.ref.set({
  filePath: destinationPath,
  fileName
}, { merge: true })));
await logAuditEvent("file.moved", {
clientId:currentClientId,
clientName:currentClientName,
targetType:"storageFile",
targetPath:destinationPath,
metadata:{ oldPath:path, newPath:destinationPath }
});
alert("File moved successfully");
refreshCurrentStorageView();
if(typeof loadSharePortalControls === "function"){
loadSharePortalControls();
}
}catch(error){
console.error("Move file error", error);
alert("Unable to move file");
}
}

function refreshCurrentStorageView(){
if(currentSubFolder){
loadSubFolder(currentSubFolder);
if(typeof loadSharePortalControls === "function"){
loadSharePortalControls();
}
return;
}
const folder = document.getElementById("folderSelect")?.value || "Horoscope";
loadFolder(folder);
if(typeof loadSharePortalControls === "function"){
loadSharePortalControls();
}
}

async function shareSingleFileWhatsApp(encodedPath, encodedUrl){
if(!currentClientId){
alert("Please select client first");
return;
}

const path = decodeURIComponent(encodedPath);

try{
const doc = await db.collection("clients").doc(currentClientId).get();
if(!doc.exists){
alert("Client not found");
return;
}
const data = doc.data();
const phone = (data.phones && data.phones[0]) ? data.phones[0] : "";
if(!phone){
alert("Client phone number not found.");
return;
}
const fileUrl = await storage.ref(path).getDownloadURL();
await getAudioLinksForFile(path);
const fileName = path.split("/").pop() || "file";
const firstName = String(data.fullName || "").trim().split(/\s+/)[0] || "Ji";
const message = `Namaskar ${firstName} Ji,\n\nFile: ${fileName}\n${fileUrl}\n\nThank You.`;
window.open(`https://wa.me/${normalizeWhatsAppPhone(phone)}?text=${encodeURIComponent(message)}`, "_blank");
}catch(error){
console.error("Single file WhatsApp share failed", error);
alert("Unable to share file on WhatsApp");
}
}

async function shareSingleFileEmail(encodedPath, encodedUrl){
if(!currentClientId){
alert("Please select client first");
return;
}

const path = decodeURIComponent(encodedPath);

try{
const doc = await db.collection("clients").doc(currentClientId).get();
if(!doc.exists){
alert("Client not found");
return;
}
const data = doc.data();
const email = data.email || "";
if(!email){
alert("Client email not found.");
return;
}
const fileName = path.split("/").pop();
const subject = encodeURIComponent(`Your astrology file: ${fileName}`);
const fileUrl = await storage.ref(path).getDownloadURL();
await getAudioLinksForFile(path);
const firstName = String(data.fullName || "").trim().split(/\s+/)[0] || "Ji";
const body = encodeURIComponent(`Namaskar ${firstName} Ji,\n\nFile: ${fileName}\n${fileUrl}\n\nThank You.`);
window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
}catch(error){
console.error("Single file email share failed", error);
alert("Unable to share file on email");
}
}

async function legacyBuildClientFolderTree(clientName = currentClientName){
const tree = document.getElementById("clientFolderTree");
if(!tree || !clientName) return;

tree.innerHTML = `<div class="folder-tree-loading">Loading folders...</div>`;

try{
const resolvedClientFolderName = typeof resolveClientStorageFolderName === "function"
? await resolveClientStorageFolderName(clientName)
: clientName;
const rootPath = "clients/" + resolvedClientFolderName;
const rootResult = await storage.ref(rootPath).listAll();
const existingFolders = rootResult.prefixes.map(folder => ({ name: folder.name, fullPath: folder.fullPath }));
const existingNames = new Set(existingFolders.map(folder => folder.name));
const allFolderNames = Array.from(new Set([...standardClientFolders, ...existingFolders.map(folder => folder.name)]));
const rootFolders = allFolderNames
.map(name => ({
name,
fullPath: rootPath + "/" + name
}))
.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

tree.innerHTML = `
<div class="folder-tree-root">
  <button type="button" class="folder-tree-node root" onclick="openStorageFolderPath('${rootPath}', '${escapeStorageHtml(clientName)}', currentClientName, true)">
    <span class="folder-tree-arrow">⌄</span>
    <span class="folder-tree-icon">📁</span>
    <span>${escapeStorageHtml(clientName)}</span>
  </button>
  <div class="folder-tree-children">
    ${rootFolders.map(folder => renderFolderTreeNode(folder, 1)).join("")}
  </div>
</div>
`;
}catch(error){
console.error("Unable to build folder tree", error);
tree.innerHTML = `<div class="folder-tree-loading">Folder tree load nahi ho pa raha.</div>`;
}
}

function legacyRenderFolderTreeNode(folder, level){
const encodedPath = encodeURIComponent(folder.fullPath);
return `
<div class="folder-tree-branch" data-path="${escapeStorageHtml(folder.fullPath)}">
  <button type="button" class="folder-tree-node" style="padding-left:${12 + level * 16}px" onclick="selectFolderTreeNode('${encodedPath}', '${escapeStorageHtml(folder.name)}')">
    <span class="folder-tree-arrow" onclick="event.stopPropagation(); toggleFolderTreeNode('${encodedPath}', ${level + 1})">›</span>
    <span class="folder-tree-icon">📁</span>
    <span>${escapeStorageHtml(folder.name)}</span>
  </button>
  <div class="folder-tree-children hidden"></div>
</div>
`;
}

async function legacyToggleFolderTreeNode(encodedPath, level){
const path = decodeURIComponent(encodedPath);
const branch = document.querySelector(`#clientFolderTree [data-path="${CSS.escape(path)}"]`);
if(!branch) return;

const children = branch.querySelector(":scope > .folder-tree-children");
const arrow = branch.querySelector(":scope > .folder-tree-node .folder-tree-arrow");
if(!children) return;

if(!children.classList.contains("hidden")){
children.classList.add("hidden");
if(arrow) arrow.textContent = "›";
return;
}

if(!children.dataset.loaded){
children.innerHTML = `<div class="folder-tree-loading" style="padding-left:${12 + level * 16}px">Loading...</div>`;
try{
const result = await storage.ref(path).listAll();
const folders = result.prefixes
.map(folder => ({ name: folder.name, fullPath: folder.fullPath }))
.sort((a, b) => a.name.localeCompare(b.name));
children.innerHTML = folders.length
? folders.map(folder => renderFolderTreeNode(folder, level)).join("")
: `<div class="folder-tree-empty" style="padding-left:${12 + level * 16}px">This folder has no subfolders.</div>`;
children.dataset.loaded = "true";
}catch(error){
console.error("Unable to load tree children", error);
children.innerHTML = `<div class="folder-tree-empty" style="padding-left:${12 + level * 16}px">Unable to load.</div>`;
}
}

children.classList.remove("hidden");
if(arrow) arrow.textContent = "⌄";
}

function legacySelectFolderTreeNode(encodedPath, folderName){
const path = decodeURIComponent(encodedPath);
document.querySelectorAll("#clientFolderTree .folder-tree-node.active").forEach(node => node.classList.remove("active"));
const branch = document.querySelector(`#clientFolderTree [data-path="${CSS.escape(path)}"]`);
const node = branch?.querySelector(":scope > .folder-tree-node");
if(node) node.classList.add("active");
openStorageFolderPath(path, folderName, currentClientName, true);
}

function storagePathDomId(path){
return "storage_link_" + btoa(unescape(encodeURIComponent(path))).replace(/[^a-zA-Z0-9]/g, "");
}

let activeStorageEntriesCache = [];

function formatStorageDate(value){
if(!value) return "";
const date = new Date(value);
if(Number.isNaN(date.getTime())) return "";
return date.toLocaleString("en-IN", {
day:"2-digit",
month:"short",
year:"numeric",
hour:"2-digit",
minute:"2-digit"
});
}

function filterStorageFileList(){
const query = String(document.getElementById("storageFileSearch")?.value || "").toLowerCase().trim();
document.querySelectorAll("#filesList .storage-filterable-file").forEach(row => {
const text = row.dataset.searchText || "";
row.classList.toggle("hidden", query && !text.includes(query));
});
}

function openFileSharePopup(encodedPath, encodedUrl){
const path = decodeURIComponent(encodedPath);
const url = decodeURIComponent(encodedUrl || "");
const existing = document.getElementById("fileShareQuickPopup");
if(existing) existing.remove();
const popup = document.createElement("div");
popup.id = "fileShareQuickPopup";
popup.className = "file-share-popover";
popup.innerHTML = `
<div class="file-share-popover-box">
<strong>${escapeStorageHtml(path.split("/").pop() || "File")}</strong>
<button type="button" onclick="shareSingleFileWhatsApp('${encodeURIComponent(path)}', '${encodeURIComponent(url)}'); closeFileSharePopup();">WhatsApp</button>
<button type="button" onclick="shareSingleFileEmail('${encodeURIComponent(path)}', '${encodeURIComponent(url)}'); closeFileSharePopup();">Email</button>
<button type="button" onclick="closeFileSharePopup()">Cancel</button>
</div>
`;
document.body.appendChild(popup);
}

function closeFileSharePopup(){
document.getElementById("fileShareQuickPopup")?.remove();
}

function getSelectedStorageFiles(){
return Array.from(document.querySelectorAll(".storage-file-check:checked"))
.map(input => input.value)
.filter(Boolean);
}

async function createSelectedFilesPortalData(filePaths){
if(!currentClientId || !filePaths.length){
alert("Please select one or more files.");
return null;
}
const doc = await db.collection("clients").doc(currentClientId).get();
if(!doc.exists){
alert("Client not found");
return null;
}
const data = doc.data() || {};
const token = typeof generateToken === "function" ? generateToken() : Math.random().toString(36).slice(2) + Date.now();
const scope = {
folderPath:"",
filePath:"",
filePaths,
createdAt: firebase.firestore.FieldValue.serverTimestamp()
};
await db.collection("clients").doc(currentClientId).set({
accessToken: token,
portalShareScope: scope
}, { merge:true });
try{
await db.collection("portalLinks").doc(token).set({
token,
clientId: currentClientId,
clientName: data.fullName || currentClientName || "",
status:"active",
folderPath:"",
filePath:"",
filePaths,
createdAt: firebase.firestore.FieldValue.serverTimestamp()
});
}catch(error){
console.warn("Selected files portal backup failed; client token fallback will be used.", error);
}
const firstFileName = filePaths[0]?.split("/").pop() || "Selected-Files";
const safeName = encodeURIComponent(firstFileName.replace(/\s+/g, "-"));
const link = `${window.location.origin}/share/${safeName}${filePaths.length > 1 ? "-and-more" : ""}?token=${encodeURIComponent(token)}`;
const firstName = String(data.fullName || "").trim().split(/\s+/)[0] || "Ji";
const fileList = filePaths.map(path => `- ${path.split("/").pop()}`).join("\n");
return {
client:data,
link,
message:`Namaskar ${firstName} Ji,\n\nPlease open your shared file${filePaths.length > 1 ? "s" : ""} below:\n${fileList}\n\n${link}\n\nThank You.`
};
}

function openSelectedFilesSharePopup(){
const filePaths = getSelectedStorageFiles();
if(!filePaths.length){
alert("Please select files first.");
return;
}
const existing = document.getElementById("fileShareQuickPopup");
if(existing) existing.remove();
const popup = document.createElement("div");
popup.id = "fileShareQuickPopup";
popup.className = "file-share-popover";
popup.innerHTML = `
<div class="file-share-popover-box">
<strong>${filePaths.length} file selected</strong>
<button type="button" onclick="shareSelectedFilesWhatsApp(); closeFileSharePopup();">WhatsApp</button>
<button type="button" onclick="shareSelectedFilesEmail(); closeFileSharePopup();">Email</button>
<button type="button" onclick="copySelectedFilesShareMessage()">Copy Message</button>
<button type="button" onclick="closeFileSharePopup()">Cancel</button>
</div>
`;
document.body.appendChild(popup);
}

async function buildSelectedFilesShareMessage(){
const filePaths = getSelectedStorageFiles();
if(!filePaths.length){
alert("Please select files first.");
return null;
}
const doc = await db.collection("clients").doc(currentClientId).get();
if(!doc.exists){
alert("Client not found");
return null;
}
const client = doc.data() || {};
const files = await Promise.all(filePaths.map(async path => ({
name: path.split("/").pop() || "file",
url: await storage.ref(path).getDownloadURL()
})));
const firstName = String(client.fullName || "").trim().split(/\s+/)[0] || "Ji";
const fileLines = files.map(file => `${file.name}\n${file.url}`).join("\n\n");
const message = `Namaskar ${firstName} Ji,\n\nPlease open your astrology file${files.length > 1 ? "s" : ""} below:\n\n${fileLines}\n\nThank You.`;
return { client, message };
}

async function copyTextToClipboard(text){
if(navigator.clipboard && window.isSecureContext){
await navigator.clipboard.writeText(text);
return;
}
const textarea = document.createElement("textarea");
textarea.value = text;
textarea.style.position = "fixed";
textarea.style.left = "-9999px";
textarea.style.top = "-9999px";
document.body.appendChild(textarea);
textarea.focus();
textarea.select();
document.execCommand("copy");
textarea.remove();
}

async function copySelectedFilesShareMessage(){
try{
const shareData = await buildSelectedFilesShareMessage();
if(!shareData) return;
await copyTextToClipboard(shareData.message);
alert("Message copied.");
}catch(error){
console.error("Copy selected files message failed", error);
alert("Message copy nahi ho pa raha.");
}
}

async function shareSelectedFilesWhatsApp(){
try{
const shareData = await buildSelectedFilesShareMessage();
if(!shareData) return;
const phone = Array.isArray(shareData.client.phones) ? shareData.client.phones[0] : "";
if(!phone){
alert("Client phone number not found.");
return;
}
const cleanPhone = typeof normalizeWhatsAppPhone === "function" ? normalizeWhatsAppPhone(phone) : String(phone).replace(/[^\d]/g, "");
window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(shareData.message)}`, "_blank");
}catch(error){
console.error("Selected files WhatsApp share failed", error);
alert("Unable to share selected files on WhatsApp");
}
}

async function shareSelectedFilesEmail(){
try{
const shareData = await buildSelectedFilesShareMessage();
if(!shareData) return;
const email = shareData.client.email || "";
if(!email){
alert("Client email not found.");
return;
}
window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("Your astrology files")}&body=${encodeURIComponent(shareData.message)}`;
}catch(error){
console.error("Selected files email share failed", error);
alert("Unable to share selected files on email");
}
}

async function getResolvedCurrentClientFolderName(){
if(!currentClientName){
  return "";
}
if(typeof resolveClientStorageFolderName === "function"){
  return await resolveClientStorageFolderName(currentClientName);
}
return currentClientName;
}

async function getAudioLinksForFile(filePath){
const snapshot = await db.collection("fileAudioLinks")
.where("clientId", "==", currentClientId || "")
.where("filePath", "==", filePath)
.get();
const links = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
if(links.length){
return links;
}
return await autoCreateAudioLinkForFile(filePath);
}

async function autoCreateAudioLinkForFile(filePath){
if(!currentClientId || !currentClientName || !filePath){
return [];
}

try{
const resolvedClientFolderName = await getResolvedCurrentClientFolderName();
const fileName = filePath.split("/").pop() || "";
const fileBaseName = fileName.replace(/\.[^/.]+$/, "").toLowerCase();
if(!fileBaseName){
return [];
}

const audioResult = await storage.ref(`clients/${resolvedClientFolderName}/Audio`).listAll();
const matchedAudio = audioResult.items.find(item => {
const audioBaseName = item.name.replace(/\.[^/.]+$/, "").toLowerCase();
return item.name !== ".keep" && audioBaseName === fileBaseName;
});

if(!matchedAudio){
return [];
}

const existing = await db.collection("fileAudioLinks")
.where("clientId", "==", currentClientId)
.where("audioPath", "==", matchedAudio.fullPath)
.get();
const matchingExisting = existing.docs
.map(doc => ({ id: doc.id, ...doc.data() }))
.find(link => link.filePath === filePath);

if(matchingExisting){
return [matchingExisting];
}

const audioUrl = await matchedAudio.getDownloadURL();
const docRef = await db.collection("fileAudioLinks").add({
clientId: currentClientId,
clientName: currentClientName,
filePath,
fileName,
audioPath: matchedAudio.fullPath,
audioName: matchedAudio.name,
audioUrl,
createdAt: firebase.firestore.FieldValue.serverTimestamp(),
autoLinked: true
});

return [{
id: docRef.id,
clientId: currentClientId,
clientName: currentClientName,
filePath,
fileName,
audioPath: matchedAudio.fullPath,
audioName: matchedAudio.name,
audioUrl,
autoLinked: true
}];
}catch(error){
console.warn("Unable to auto-link matching audio", error);
return [];
}
}

async function renderAttachedAudioLinks(filePath){
const box = document.getElementById(storagePathDomId(filePath));
const badge = document.getElementById(storagePathDomId(filePath) + "_badge");
if(!box) return;

try{
const links = await getAudioLinksForFile(filePath);
if(!links.length){
box.innerHTML = "";
if(badge){
badge.classList.add("hidden");
badge.textContent = "";
}
return;
}

if(badge){
badge.classList.remove("hidden");
 badge.textContent = "";
 badge.title = links.length > 1 ? `${links.length} audio attached` : "Audio attached";
}

box.innerHTML = "";
}catch(error){
console.error("Unable to render attached audio", error);
box.innerHTML = "";
}
}

async function attachAudioToFile(encodedFilePath){
if(!currentClientId || !currentClientName){
alert("Please select client first");
return;
}

const filePath = decodeURIComponent(encodedFilePath);

try{
const resolvedClientFolderName = await getResolvedCurrentClientFolderName();
const audioResult = await storage.ref("clients/" + resolvedClientFolderName + "/Audio").listAll();
const audioFiles = audioResult.items.filter(item => item.name !== ".keep");

if(!audioFiles.length){
alert("Is client ke Audio folder me koi audio file nahi hai.");
return;
}

const optionsText = audioFiles.map((file, index) => `${index + 1}. ${file.name}`).join("\n");
const choice = prompt("Attach kaunsi audio file?\n\n" + optionsText + "\n\nNumber enter kijiye:");
const selectedIndex = Number(choice) - 1;

if(Number.isNaN(selectedIndex) || selectedIndex < 0 || selectedIndex >= audioFiles.length){
return;
}

const audioRef = audioFiles[selectedIndex];
const audioUrl = await audioRef.getDownloadURL();
const linkResult = await createFileAudioLink(filePath, audioRef, audioUrl, {
replaceExisting: true
});
alert(`Audio file attached successfully as ${linkResult.audioName}`);
renderAttachedAudioLinks(filePath);
}catch(error){
console.error("Attach audio error", error);
alert("Unable to attach audio file");
}
}

async function createFileAudioLink(filePath, audioRef, audioUrl, options = {}){
if(!currentClientId || !currentClientName){
throw new Error("Client not selected");
}

const resolvedClientFolderName = await getResolvedCurrentClientFolderName();
const fileBaseName = (filePath.split("/").pop() || "linked-file").replace(/\.[^/.]+$/, "");
const forcedExtension = options.extension || "";
const detectedExtension = forcedExtension || ((audioRef.name.match(/\.[^/.]+$/)?.[0]) || ".webm");
const renamedAudioName = options.audioName || `${fileBaseName}${detectedExtension}`;
const renamedAudioPath = `clients/${resolvedClientFolderName}/Audio/${renamedAudioName}`;
let finalAudioRef = audioRef;
let finalAudioUrl = audioUrl;

if(audioRef.fullPath !== renamedAudioPath){
  const audioBlob = await fetch(audioUrl).then(res => res.blob());
  finalAudioRef = storage.ref(renamedAudioPath);
  await finalAudioRef.put(audioBlob, {
    contentType: audioBlob.type || "audio/webm",
    customMetadata: {
      sourceAudioPath: audioRef.fullPath,
      linkedFilePath: filePath
    }
  });
  finalAudioUrl = await finalAudioRef.getDownloadURL();
  if(typeof loadAudioList === "function"){
    loadAudioList();
  }
}

if(options.replaceExisting){
  const existingLinks = await db.collection("fileAudioLinks")
  .where("clientId", "==", currentClientId)
  .where("filePath", "==", filePath)
  .get();

  await Promise.all(existingLinks.docs.map(async docSnap => {
    const data = docSnap.data() || {};
    try{
      if(data.audioPath && data.audioPath !== finalAudioRef.fullPath){
        await storage.ref(data.audioPath).delete().catch(() => {});
      }
    }catch(error){
      console.warn("Unable to delete previously attached audio", error);
    }
    await docSnap.ref.delete();
  }));
}

await db.collection("fileAudioLinks").add({
  clientId: currentClientId,
  clientName: currentClientName,
  filePath,
  fileName: filePath.split("/").pop(),
  audioPath: finalAudioRef.fullPath,
  audioName: renamedAudioName,
  audioUrl: finalAudioUrl,
  createdAt: firebase.firestore.FieldValue.serverTimestamp()
});

if(filePath.toLowerCase().endsWith(".pdf") && !options.skipPdfRefresh){
  const targetUrl = await storage.ref(filePath).getDownloadURL();
  await createAudioCoverPdf(
    encodeURIComponent(filePath),
    encodeURIComponent(targetUrl),
    {
      silent: true,
      overwriteOriginal: true
    }
  );
}

return {
  audioRef: finalAudioRef,
  audioUrl: finalAudioUrl,
  audioName: renamedAudioName
};
}

async function removeAudioAttachment(linkId, encodedFilePath){
if(!confirm("Remove this audio attachment?")) return;
const filePath = decodeURIComponent(encodedFilePath);
try{
await db.collection("fileAudioLinks").doc(linkId).delete();
if(filePath.toLowerCase().endsWith(".pdf")){
await rebuildPdfFromAttachedAudio(filePath, { silent: true });
}
renderAttachedAudioLinks(filePath);
}catch(error){
console.error("Remove audio attachment error", error);
alert("Unable to remove audio attachment");
}
}

async function buildFileShareMessage(data, filePath, directUrl){
const fileName = filePath.split("/").pop();
const firstName = String(data.fullName || "").trim().split(/\s+/)[0] || "Ji";
let message =
`Namaskar ${firstName} Ji,\n\nPlease find your file below:\n\n${fileName}\n${directUrl}`;

try{
const links = await getAudioLinksForFile(filePath);
if(links.length){
message += "\n\nAttached audio:";
links.forEach(link => {
message += `\n${link.audioName || "Audio"}\n${link.audioUrl || ""}`;
});
}
}catch(error){
console.error("Unable to load audio links for share", error);
}

message += "\n\nThank You.";
return message;
}

async function renderStorageEntries(result){
const list = document.getElementById("filesList");
if(!list) return;

const visibleItems = await Promise.all(result.items
.filter(file => file.name !== ".keep")
.map(async file => {
const [url, metadata] = await Promise.all([
file.getDownloadURL(),
file.getMetadata().catch(() => ({}))
]);
return {
file,
url,
timeCreated: metadata.timeCreated || "",
updated: metadata.updated || "",
size: metadata.size || 0
};
}));

visibleItems.sort((a, b) => new Date(b.timeCreated || b.updated || 0) - new Date(a.timeCreated || a.updated || 0));
const sortedFolders = [...result.prefixes]
.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
activeStorageEntriesCache = visibleItems;
list.innerHTML = `
<div class="storage-file-toolbar">
<input type="search" id="storageFileSearch" placeholder="Search files..." oninput="filterStorageFileList()">
<span>Latest files top par hain.</span>
</div>
`;

if(sortedFolders.length === 0 && visibleItems.length === 0){
list.innerHTML += "<p>No files found</p>";
return;
}

sortedFolders.forEach(folder => {
const encodedFolderPath = encodeURIComponent(folder.fullPath);
list.innerHTML += `
<div class="file-item file-folder-item">
<span class="storage-folder-name" onclick="loadSubFolder('${folder.fullPath}')">Folder: ${escapeStorageHtml(folder.name)}</span>
<div class="file-action-group">
<button type="button" onclick="event.stopPropagation(); loadSubFolder('${folder.fullPath}')">Open</button>
<button type="button" onclick="event.stopPropagation(); renameStorageFolder('${encodedFolderPath}')">Edit Name</button>
<button type="button" onclick="event.stopPropagation(); deleteStorageFolder('${encodedFolderPath}')" style="background:#ef4444;color:white;">Delete</button>
</div>
</div>
`;
});

Promise.all(visibleItems.map(async entry => {
const file = entry.file;
const url = entry.url;
const encodedPath = encodeURIComponent(file.fullPath);
const encodedUrl = encodeURIComponent(url);
const linkBoxId = storagePathDomId(file.fullPath);
const uploadedLabel = formatStorageDate(entry.timeCreated || entry.updated);
return {
html: `
<div class="file-item storage-file-with-audio storage-filterable-file" data-search-text="${escapeStorageHtml(`${file.name} ${uploadedLabel}`.toLowerCase())}">
<input type="checkbox" class="storage-file-check" value="${escapeStorageHtml(file.fullPath)}">
<div class="storage-file-main">
<div class="storage-file-title-row">
<a href="${url}" target="_blank">${escapeStorageHtml(file.name)}</a>
<span id="${linkBoxId}_badge" class="audio-attached-badge hidden"></span>
</div>
<small class="storage-file-date">Uploaded: ${escapeStorageHtml(uploadedLabel || "-")}</small>
<div id="${linkBoxId}" class="attached-audio-container"></div>
</div>
<div class="file-action-group">
<button type="button" onclick="renameStorageEntry('${encodedPath}')">Edit Name</button>
<button type="button" onclick="moveStorageEntry('${encodedPath}')">Move</button>
<button type="button" onclick="deleteFile('${file.fullPath}')" style="background:#ef4444;color:white;">Delete</button>
</div>
</div>
`,
path: file.fullPath
};
})).then(entries => {
list.innerHTML += entries.map(entry => entry.html).join("");
entries.forEach(entry => renderAttachedAudioLinks(entry.path));
});
}

async function ensurePdfLibLoaded(){
if(window.PDFLib) return window.PDFLib;
await new Promise((resolve, reject) => {
const existing = document.querySelector('script[data-pdf-lib="true"]');
if(existing){
existing.addEventListener("load", resolve, { once: true });
existing.addEventListener("error", reject, { once: true });
return;
}
const script = document.createElement("script");
script.src = "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js";
script.dataset.pdfLib = "true";
script.onload = resolve;
script.onerror = reject;
document.head.appendChild(script);
});
return window.PDFLib;
}

function getPdfSourceCachePath(filePath){
const safeName = btoa(unescape(encodeURIComponent(filePath))).replace(/[^a-zA-Z0-9]/g, "");
const safeClientName = normalizeStorageClientFolderName(currentClientName || "client");
return `clients/${safeClientName}/Audio/__pdf_source_cache__/${safeName}.pdf`;
}

async function getPdfBaseBytes(filePath, fallbackUrl){
const cachePath = getPdfSourceCachePath(filePath);
const cacheRef = storage.ref(cachePath);
try{
  return await cacheRef.getDownloadURL().then(url => fetch(url).then(res => res.arrayBuffer()));
}catch(error){
  const fallbackBytes = await fetch(fallbackUrl).then(res => res.arrayBuffer());
  await cacheRef.put(new Blob([fallbackBytes], { type: "application/pdf" }), {
    contentType: "application/pdf",
    customMetadata: {
      sourceFilePath: filePath,
      cacheType: "pdf-source"
    }
  });
  return fallbackBytes;
}
}

async function rebuildPdfFromAttachedAudio(filePath, options = {}){
const targetUrl = await storage.ref(filePath).getDownloadURL();
const links = await getAudioLinksForFile(filePath);

if(!links.length){
  const cachePath = getPdfSourceCachePath(filePath);
  try{
    const cacheUrl = await storage.ref(cachePath).getDownloadURL();
    const sourceBlob = await fetch(cacheUrl).then(res => res.blob());
    await storage.ref(filePath).put(sourceBlob, {
      contentType: "application/pdf",
      customMetadata: {
        sourceFilePath: filePath,
        audioAttached: "false"
      }
    });
    refreshCurrentStorageView();
  }catch(error){
    console.error("Unable to restore source PDF", error);
    if(!options.silent){
      alert("Original PDF restore nahi ho paaya.");
    }
  }
  return;
}

await createAudioCoverPdf(
  encodeURIComponent(filePath),
  encodeURIComponent(targetUrl),
  {
    silent: options.silent,
    overwriteOriginal: true
  }
);
}

async function createAudioCoverPdf(encodedFilePath, encodedFileUrl, options = {}){
const filePath = decodeURIComponent(encodedFilePath);
const fileUrl = decodeURIComponent(encodedFileUrl);

if(!filePath.toLowerCase().endsWith(".pdf")){
alert("Audio cover page sirf PDF files ke liye ban sakta hai.");
return;
}

try{
const links = await getAudioLinksForFile(filePath);
if(!links.length){
alert("Pehle is PDF ke saath audio attach kijiye.");
return;
}

const { PDFDocument, StandardFonts, rgb, PDFName, PDFString } = await ensurePdfLibLoaded();
const originalBytes = options.overwriteOriginal
? await getPdfBaseBytes(filePath, fileUrl)
: await fetch(fileUrl).then(res => res.arrayBuffer());
const originalPdf = await PDFDocument.load(originalBytes);
const newPdf = await PDFDocument.create();
const cover = newPdf.addPage([595, 842]);
const titleFont = await newPdf.embedFont(StandardFonts.HelveticaBold);
const fileName = filePath.split("/").pop();
const primaryAudio = links[0];
const templateBytes = await fetch("assets/opening-page.jpg").then(res => res.arrayBuffer());
const templateImage = await newPdf.embedJpg(templateBytes);
cover.drawImage(templateImage, {
  x: 0,
  y: 0,
  width: 595,
  height: 842
});

const audioIconCenterX = 297.5;
const audioIconCenterY = 266;
cover.drawCircle({
  x: audioIconCenterX,
  y: audioIconCenterY,
  size: 27,
  color: rgb(0.93, 0.42, 0.08)
});
cover.drawText("AUDIO", {
  x: 274,
  y: 262,
  size: 8,
  font: titleFont,
  color: rgb(1, 1, 1)
});
cover.drawText(`Date: ${new Date().toLocaleDateString("en-GB").replace(/\//g, "-")}`, {
  x: 250,
  y: 153,
  size: 11,
  font: titleFont,
  color: rgb(0.45, 0.68, 0.70)
});
cover.drawText(fileName.replace(/\.pdf$/i, ""), {
  x: 40,
  y: 36,
  size: 11,
  font: titleFont,
  color: rgb(0.76, 0.36, 0.11),
  maxWidth: 520
});

if(primaryAudio.audioUrl){
  const annotation = newPdf.context.obj({
    Type: PDFName.of("Annot"),
    Subtype: PDFName.of("Link"),
    Rect: [audioIconCenterX - 34, audioIconCenterY - 34, audioIconCenterX + 34, audioIconCenterY + 34],
    Border: [0, 0, 0],
    A: newPdf.context.obj({
      Type: PDFName.of("Action"),
      S: PDFName.of("URI"),
      URI: PDFString.of(primaryAudio.audioUrl)
    })
  });
  const annotationRef = newPdf.context.register(annotation);
  cover.node.set(PDFName.of("Annots"), newPdf.context.obj([annotationRef]));
}

const copiedPages = await newPdf.copyPages(originalPdf, originalPdf.getPageIndices());
copiedPages.forEach(page => newPdf.addPage(page));
const pdfBytes = await newPdf.save();
const blob = new Blob([pdfBytes], { type: "application/pdf" });
const parentPath = filePath.split("/").slice(0, -1).join("/");
const destinationPath = options.overwriteOriginal
? filePath
: parentPath + "/" + fileName.replace(/\.pdf$/i, "") + " - With Audio Link.pdf";

await storage.ref(destinationPath).put(blob, {
contentType: "application/pdf",
customMetadata: {
sourceFilePath: filePath,
audioPath: primaryAudio.audioPath || "",
audioUrl: primaryAudio.audioUrl || "",
audioAttached: "true"
}
});

if(!options.silent){
alert(options.overwriteOriginal ? "Original PDF updated with attached audio" : "Audio cover PDF created successfully");
}
refreshCurrentStorageView();
}catch(error){
console.error("Audio cover PDF error", error);
if(!options.silent){
alert("Unable to create audio cover PDF");
}
throw error;
}
}

async function listStorageFilesRecursive(folderRef){
const result = await folderRef.listAll();
let files = [...result.items];
for(const prefix of result.prefixes){
const childFiles = await listStorageFilesRecursive(prefix);
files = files.concat(childFiles);
}
return files;
}

async function deleteStorageFolder(encodedPath){
if(!requirePermission("files:delete", "Sirf owner/admin folder delete kar sakta hai.")){
return;
}

const folderPath = decodeURIComponent(encodedPath);
const folderName = folderPath.split("/").pop() || "folder";

if(!confirm(`Delete folder "${folderName}" and all files inside it?`)){
return;
}

try{
const files = await listStorageFilesRecursive(storage.ref(folderPath));
await Promise.all(files.map(fileRef => fileRef.delete()));
await logAuditEvent("folder.deleted", {
clientId:currentClientId,
clientName:currentClientName,
targetType:"storageFolder",
targetPath:folderPath,
metadata:{ fileCount:files.length }
});
alert("Folder deleted successfully");
if(folderPath.includes("/MatchMaking") && typeof refreshMatchMakingSubFolders === "function"){
refreshMatchMakingSubFolders();
}
const parentPath = folderPath.split("/").slice(0, -1).join("/");
if(parentPath){
openStorageFolderPath(parentPath, parentPath.split("/").pop(), currentClientName, true);
}else{
refreshCurrentStorageView();
}
}catch(error){
console.error("Folder delete error", error);
alert("Unable to delete folder");
}
}

async function renameStorageFolder(encodedPath){
const oldFolderPath = decodeURIComponent(encodedPath);
const oldName = oldFolderPath.split("/").pop() || "";
const newName = prompt("Enter new folder name", oldName);

if(!newName || newName.trim() === "" || newName.trim() === oldName){
return;
}

const cleanName = newName.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim();
if(!cleanName){
alert("Enter a valid folder name");
return;
}

try{
const parentPath = oldFolderPath.split("/").slice(0, -1).join("/");
const newFolderPath = parentPath + "/" + cleanName;
const files = await listStorageFilesRecursive(storage.ref(oldFolderPath));

if(files.length === 0){
await storage.ref(newFolderPath + "/.keep").put(new Blob(["folder"], { type: "text/plain" }), { contentType: "text/plain" });
}else{
for(const fileRef of files){
const relativePath = fileRef.fullPath.substring(oldFolderPath.length + 1);
const url = await fileRef.getDownloadURL();
const blob = await fetch(url).then(res => res.blob());
await storage.ref(newFolderPath + "/" + relativePath).put(blob);
}
await Promise.all(files.map(fileRef => fileRef.delete()));
}

await logAuditEvent("folder.renamed", {
clientId:currentClientId,
clientName:currentClientName,
targetType:"storageFolder",
targetPath:newFolderPath,
metadata:{ oldPath:oldFolderPath, newPath:newFolderPath }
});
alert("Folder renamed successfully");
if(oldFolderPath.includes("/MatchMaking") && typeof refreshMatchMakingSubFolders === "function"){
refreshMatchMakingSubFolders();
}
openStorageFolderPath(newFolderPath, cleanName, currentClientName, true);
}catch(error){
console.error("Folder rename error", error);
alert("Unable to rename folder");
}
}

async function buildClientFolderTree(clientName = currentClientName){
const tree = document.getElementById("clientFolderTree");
if(!tree || !clientName) return;

const resolvedClientFolderName = typeof resolveClientStorageFolderName === "function"
? await resolveClientStorageFolderName(clientName)
: clientName;
const rootPath = "clients/" + resolvedClientFolderName;
tree.innerHTML = renderClientFolderTreeShell(clientName, rootPath, []);

try{
const rootResult = await storage.ref(rootPath).listAll();
const existingFolders = rootResult.prefixes.map(folder => ({
name: folder.name,
fullPath: folder.fullPath
}));
const existingNames = new Set(existingFolders.map(folder => folder.name));
const allFolderNames = Array.from(new Set([...standardClientFolders, ...existingFolders.map(folder => folder.name)]));
const rootFolders = allFolderNames
.map(name => ({
name,
fullPath: rootPath + "/" + name
}))
.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
tree.innerHTML = renderClientFolderTreeShell(clientName, rootPath, rootFolders);
}catch(error){
console.error("Unable to build folder tree", error);
const fallbackFolders = standardClientFolders.map(name => ({
name,
fullPath: rootPath + "/" + name
}));
tree.innerHTML = renderClientFolderTreeShell(clientName, rootPath, fallbackFolders);
}
}

function renderClientFolderTreeShell(clientName, rootPath, rootFolders){
return `
<div class="folder-tree-root">
  <button type="button" class="folder-tree-node root" onclick="openStorageFolderPath('${rootPath}', '${escapeStorageHtml(clientName)}', currentClientName, true)">
    <span class="folder-tree-arrow">v</span>
    <span class="folder-tree-icon">Folder</span>
    <span>${escapeStorageHtml(clientName)}</span>
  </button>
  <div class="folder-tree-children">
    ${rootFolders.length ? rootFolders.map(folder => renderFolderTreeNode(folder, 1)).join("") : `<div class="folder-tree-loading">Loading folders...</div>`}
  </div>
</div>
`;
}

function renderFolderTreeNode(folder, level){
const encodedPath = encodeURIComponent(folder.fullPath);
return `
<div class="folder-tree-branch" data-path="${escapeStorageHtml(folder.fullPath)}">
  <button type="button" class="folder-tree-node" style="padding-left:${12 + level * 16}px" onclick="selectFolderTreeNode('${encodedPath}', '${escapeStorageHtml(folder.name)}')">
    <span class="folder-tree-arrow" onclick="event.stopPropagation(); toggleFolderTreeNode('${encodedPath}', ${level + 1})">›</span>
    <span class="folder-tree-icon">Folder</span>
    <span>${escapeStorageHtml(folder.name)}</span>
  </button>
  <div class="folder-tree-children hidden"></div>
</div>
`;
}

async function toggleFolderTreeNode(encodedPath, level){
const path = decodeURIComponent(encodedPath);
const branch = document.querySelector(`#clientFolderTree [data-path="${CSS.escape(path)}"]`);
if(!branch) return;

const children = branch.querySelector(":scope > .folder-tree-children");
const arrow = branch.querySelector(":scope > .folder-tree-node .folder-tree-arrow");
if(!children) return;

if(!children.classList.contains("hidden")){
children.classList.add("hidden");
if(arrow) arrow.textContent = "›";
return;
}

if(!children.dataset.loaded){
children.innerHTML = `<div class="folder-tree-loading" style="padding-left:${12 + level * 16}px">Loading...</div>`;
try{
const result = await storage.ref(path).listAll();
const folders = result.prefixes
.map(folder => ({ name: folder.name, fullPath: folder.fullPath }))
.sort((a, b) => a.name.localeCompare(b.name));
children.innerHTML = folders.length
? folders.map(folder => renderFolderTreeNode(folder, level)).join("")
: `<div class="folder-tree-empty" style="padding-left:${12 + level * 16}px">This folder has no subfolders.</div>`;
children.dataset.loaded = "true";
}catch(error){
console.error("Unable to load tree children", error);
children.innerHTML = `<div class="folder-tree-empty" style="padding-left:${12 + level * 16}px">Unable to load.</div>`;
}
}

children.classList.remove("hidden");
if(arrow) arrow.textContent = "v";
}

function selectFolderTreeNode(encodedPath, folderName){
const path = decodeURIComponent(encodedPath);
document.querySelectorAll("#clientFolderTree .folder-tree-node.active").forEach(node => node.classList.remove("active"));
const branch = document.querySelector(`#clientFolderTree [data-path="${CSS.escape(path)}"]`);
const node = branch?.querySelector(":scope > .folder-tree-node");
if(node) node.classList.add("active");
openStorageFolderPath(path, folderName, currentClientName, true);
}




