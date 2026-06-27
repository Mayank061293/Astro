let libraryClients = [];
let libraryFilesCache = [];
let latestLibraryShareLink = "";
let libraryFolders = [];

const LIBRARY_CATEGORIES = [
"Service Brochures",
"Payment QR",
"Birthday Wishes",
"Festival Wishes",
"Special Dates",
"Images",
"Other"
];

function escapeLibraryHtml(value){
return String(value || "")
.replace(/&/g, "&amp;")
.replace(/</g, "&lt;")
.replace(/>/g, "&gt;")
.replace(/"/g, "&quot;")
.replace(/'/g, "&#39;");
}

function cleanLibraryFileName(name){
return String(name || "file")
.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ")
.replace(/\s+/g, " ")
.trim();
}

function getLibraryClientLabel(client){
const name = typeof formatClientDisplayName === "function"
? formatClientDisplayName(client, getClientDuplicateCounts(libraryClients))
: (client.fullName || "Client");
const city = client.city ? ` - ${client.city}` : "";
const phone = Array.isArray(client.phones) && client.phones[0] ? ` (${client.phones[0]})` : "";
return `${name}${city}${phone}`;
}

async function openLibraryModule(){
const modal = document.getElementById("libraryModal");
if(!modal) return;
modal.classList.remove("hidden");
document.body.style.overflow = "hidden";
await Promise.all([
loadLibraryFiles(),
loadLibraryClients()
]);
updateLibraryShareSummary();
}

function closeLibraryModule(){
const modal = document.getElementById("libraryModal");
if(modal){
modal.classList.add("hidden");
}
document.body.style.overflow = "";
}

async function uploadLibraryFiles(){
const input = document.getElementById("libraryFileInput");
const category = document.getElementById("libraryCategory")?.value || "Other";
const files = Array.from(input?.files || []);
if(!files.length){
alert("Please select library files.");
return;
}

try{
await Promise.all(files.map(file => {
const cleanName = cleanLibraryFileName(file.name);
return storage.ref(`library/${category}/${cleanName}`).put(file, {
contentType: file.type || "application/octet-stream",
customMetadata: {
category,
uploadedAt: new Date().toISOString()
}
});
}));
if(input) input.value = "";
alert("Library files uploaded.");
await loadLibraryFiles(true);
}catch(error){
console.error("Library upload failed", error);
alert("Library files upload nahi ho pa rahe.");
}
}

async function loadLibraryFolders(){
try{
const result = await storage.ref("library").listAll();
const dynamicFolders = result.prefixes.map(prefix => prefix.name);
libraryFolders = [...LIBRARY_CATEGORIES, ...dynamicFolders]
.filter((name, index, list) => name && list.indexOf(name) === index)
.sort((a, b) => a.localeCompare(b, undefined, { sensitivity:"base" }));
renderLibraryFolderControls();
}catch(error){
console.warn("Unable to load library folders", error);
libraryFolders = [...LIBRARY_CATEGORIES];
renderLibraryFolderControls();
}
}

function renderLibraryFolderControls(){
const categorySelect = document.getElementById("libraryCategory");
const shareSelect = document.getElementById("libraryFolderShareSelect");
if(categorySelect){
const selected = categorySelect.value;
categorySelect.innerHTML = libraryFolders.map(folder => `<option value="${escapeLibraryHtml(folder)}">${escapeLibraryHtml(folder)}</option>`).join("");
if(selected && libraryFolders.includes(selected)){
categorySelect.value = selected;
}
}
if(shareSelect){
shareSelect.innerHTML = `<option value="">Share selected files...</option>` + libraryFolders.map(folder => `<option value="${escapeLibraryHtml(folder)}">Folder: ${escapeLibraryHtml(folder)}</option>`).join("");
}
}

async function createLibraryFolder(){
const input = document.getElementById("libraryNewFolderName");
const folderName = cleanLibraryFileName(input?.value || "");
if(!folderName){
alert("Folder name enter kijiye.");
return;
}
try{
await storage.ref(`library/${folderName}/.keep`).put(
new Blob(["folder"], { type:"text/plain" }),
{ contentType:"text/plain" }
);
if(input) input.value = "";
alert("Library folder created.");
await loadLibraryFolders();
await loadLibraryFiles(true);
}catch(error){
console.error("Library folder create failed", error);
alert("Library folder create nahi ho pa raha.");
}
}

async function listLibraryCategoryFiles(category){
try{
const result = await storage.ref(`library/${category}`).listAll();
return await Promise.all(result.items
.filter(item => item.name !== ".keep")
.map(async item => ({
name: item.name,
category,
fullPath: item.fullPath,
url: await item.getDownloadURL()
})));
}catch(error){
console.warn("Unable to load library category", category, error);
return [];
}
}

async function loadLibraryFiles(force = false){
const list = document.getElementById("libraryFilesList");
if(!list) return;

await loadLibraryFolders();

if(!force && libraryFilesCache.length){
renderLibraryFiles();
return;
}

list.innerHTML = "Loading...";
const groups = await Promise.all(libraryFolders.map(listLibraryCategoryFiles));
libraryFilesCache = groups.flat()
.sort((a, b) => `${a.category}/${a.name}`.localeCompare(`${b.category}/${b.name}`, undefined, { sensitivity:"base" }));
renderLibraryFiles();
}

function renderLibraryFiles(){
const list = document.getElementById("libraryFilesList");
if(!list) return;

if(!libraryFilesCache.length){
list.innerHTML = `<div class="library-empty">Library me abhi koi file nahi hai.</div>`;
return;
}

list.innerHTML = libraryFilesCache.map(file => `
<label class="library-file-row">
<input type="checkbox" class="library-file-check" value="${escapeLibraryHtml(file.fullPath)}" onchange="updateLibraryShareSummary()">
<span>
<strong>${escapeLibraryHtml(file.name)}</strong>
<small>${escapeLibraryHtml(file.category)}</small>
</span>
<a href="${file.url}" target="_blank" onclick="event.stopPropagation()">Open</a>
</label>
`).join("");
}

async function loadLibraryClients(){
const select = document.getElementById("libraryClientSelect");
if(!select) return;
select.innerHTML = `<option value="">Loading clients...</option>`;
try{
libraryClients = typeof getAllClientsCached === "function"
? await getAllClientsCached()
: (await db.collection("clients").get()).docs.map(doc => ({ id:doc.id, ...doc.data() }));
libraryClients.sort((a, b) => String(a.fullName || "").localeCompare(String(b.fullName || ""), undefined, { sensitivity:"base" }));
filterLibraryClients();
}catch(error){
console.error("Unable to load library clients", error);
select.innerHTML = `<option value="">Unable to load clients</option>`;
}
}

function filterLibraryClients(){
const select = document.getElementById("libraryClientSelect");
const query = String(document.getElementById("libraryClientSearch")?.value || "").toLowerCase().trim();
if(!select) return;

const filtered = libraryClients.filter(client => {
const haystack = [
client.fullName,
client.city,
client.email,
...(Array.isArray(client.phones) ? client.phones : [])
].join(" ").toLowerCase();
return !query || haystack.includes(query);
});

select.innerHTML = filtered.map(client => `
<option value="${escapeLibraryHtml(client.id)}">${escapeLibraryHtml(getLibraryClientLabel(client))}</option>
`).join("") || `<option value="">No client found</option>`;
updateLibraryShareSummary();
}

function getSelectedLibraryFiles(){
const folder = document.getElementById("libraryFolderShareSelect")?.value || "";
if(folder){
return libraryFilesCache.filter(file => file.category === folder);
}
return Array.from(document.querySelectorAll(".library-file-check:checked"))
.map(input => libraryFilesCache.find(file => file.fullPath === input.value))
.filter(Boolean);
}

function getSelectedLibraryClient(){
const clientId = document.getElementById("libraryClientSelect")?.value || "";
return libraryClients.find(client => client.id === clientId) || null;
}

function updateLibraryShareSummary(){
const summary = document.getElementById("libraryShareSummary");
if(!summary) return;
const client = getSelectedLibraryClient();
const files = getSelectedLibraryFiles();
const folder = document.getElementById("libraryFolderShareSelect")?.value || "";
summary.textContent = `${folder ? `Folder "${folder}" selected with ` : ""}${files.length} file selected${client ? ` for ${client.fullName || "client"}` : ""}.`;
}

function buildLibrarySharePath(token, files){
const firstName = files[0]?.name || "Library";
const safeName = encodeURIComponent(firstName.replace(/\s+/g, "-"));
return `${window.location.origin}/share/${safeName}${files.length > 1 ? "-and-more" : ""}?token=${encodeURIComponent(token)}`;
}

async function createLibraryShareLink(){
const client = getSelectedLibraryClient();
const files = getSelectedLibraryFiles();
if(!client){
alert("Please select client.");
return null;
}
if(!files.length){
alert("Please select one or more library files.");
return null;
}

const shareFiles = await Promise.all(files.map(async file => ({
...file,
url: file.url || await storage.ref(file.fullPath).getDownloadURL()
})));
latestLibraryShareLink = shareFiles.map(file => file.url).join("\n");
return { client, files: shareFiles, link: latestLibraryShareLink };
}

async function createLibraryPortalShareLink(){
const client = getSelectedLibraryClient();
const files = getSelectedLibraryFiles();
if(!client || !files.length){
return null;
}
const token = typeof generateToken === "function" ? generateToken() : Math.random().toString(36).slice(2) + Date.now();
const filePaths = files.map(file => file.fullPath);
await db.collection("clients").doc(client.id).set({
accessToken: token,
portalShareScope: {
folderPath: "",
filePath: "",
libraryFilePaths: filePaths,
createdAt: firebase.firestore.FieldValue.serverTimestamp()
}
}, { merge:true });
try{
await db.collection("portalLinks").doc(token).set({
token,
clientId: client.id,
clientName: client.fullName || "",
status: "active",
folderPath: "",
filePath: "",
libraryFilePaths: filePaths,
createdAt: firebase.firestore.FieldValue.serverTimestamp()
});
}catch(error){
console.warn("Library portal link backup record failed; client token fallback will be used.", error);
}

latestLibraryShareLink = buildLibrarySharePath(token, files);
return { client, files, link: latestLibraryShareLink };
}

function buildLibraryShareMessage(shareData){
const firstName = String(shareData.client.fullName || "").trim().split(/\s+/)[0] || "Ji";
const fileLinks = shareData.files.map(file => `${file.name}\n${file.url || shareData.link}`).join("\n\n");
return `Namaskar ${firstName} Ji,\n\nPlease open the shared library file${shareData.files.length > 1 ? "s" : ""} below:\n\n${fileLinks}\n\nThank You.`;
}

async function shareLibraryToClientWhatsApp(){
try{
const shareData = await createLibraryShareLink();
if(!shareData) return;
const phone = Array.isArray(shareData.client.phones) ? shareData.client.phones[0] : "";
if(!phone){
alert("Selected client phone number nahi mila.");
return;
}
const cleanPhone = typeof normalizeWhatsAppPhone === "function"
? normalizeWhatsAppPhone(phone)
: String(phone).replace(/[^\d]/g, "");
window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(buildLibraryShareMessage(shareData))}`, "_blank");
}catch(error){
console.error("Library WhatsApp share failed", error);
alert("Library files WhatsApp par share nahi ho pa rahe.");
}
}

async function shareLibraryToClientEmail(){
try{
const shareData = await createLibraryShareLink();
if(!shareData) return;
const email = shareData.client.email || "";
if(!email){
alert("Selected client email nahi mila.");
return;
}
window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("Shared Library Files")}&body=${encodeURIComponent(buildLibraryShareMessage(shareData))}`;
}catch(error){
console.error("Library email share failed", error);
alert("Library files email par share nahi ho pa rahe.");
}
}

async function copyLibraryShareLink(){
try{
const shareData = await createLibraryShareLink();
if(!shareData) return;
await navigator.clipboard.writeText(shareData.link);
alert("Library share link copied.");
}catch(error){
console.error("Library link copy failed", error);
alert("Library link copy nahi ho pa rahi.");
}
}
