function getClientDisplayNameParts(client){
const fullName = String(client?.fullName || client || "").trim();
const underscoreIndex = fullName.lastIndexOf("_");
const suffixCity = underscoreIndex > 0 ? fullName.slice(underscoreIndex + 1).trim() : "";
const baseName = underscoreIndex > 0 ? fullName.slice(0, underscoreIndex).trim() : fullName;
const city = String(client?.city || suffixCity || "").trim();
return {
baseName: baseName || fullName || "Selected client",
city
};
}

function clientEscape(value){
return String(value ?? "")
.replace(/&/g, "&amp;")
.replace(/</g, "&lt;")
.replace(/>/g, "&gt;")
.replace(/"/g, "&quot;")
.replace(/'/g, "&#39;");
}

function getClientDuplicateCounts(clients){
const counts = new Map();
(clients || []).forEach(client => {
const key = getClientDisplayNameParts(client).baseName.toLowerCase();
counts.set(key, (counts.get(key) || 0) + 1);
});
return counts;
}

function formatClientDisplayName(client, duplicateCounts){
const parts = getClientDisplayNameParts(client);
const key = parts.baseName.toLowerCase();
if((duplicateCounts?.get(key) || 0) > 1 && parts.city){
return `${parts.baseName}_${parts.city}`;
}
return parts.baseName;
}

function getClientStorageFolderName(client){
const rawName = client?.folderSafeName || client?.legacyFullName || client?.fullName || "";
if(typeof normalizeStorageClientFolderName === "function"){
return normalizeStorageClientFolderName(rawName);
}
return String(rawName || "")
.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ")
.replace(/\s+/g, " ")
.trim();
}

async function ensureClientStandardFolders(clientFolderName){
if(!clientFolderName || !window.storage){
return;
}

const folders = Array.isArray(window.standardClientFolders)
? window.standardClientFolders
: ["Accounts", "Audio", "Horoscope", "MatchMaking", "Media"];

await Promise.all(folders.map(folderName => {
const keepRef = storage.ref(`clients/${clientFolderName}/${folderName}/.keep`);
return keepRef.put(new Blob(["folder"], { type:"text/plain" }), { contentType:"text/plain" })
.catch(error => {
console.warn("Unable to ensure client folder", clientFolderName, folderName, error);
});
}));
}

function updateClientWorkspaceCards(clientName){
const cards = document.getElementById("clientWorkspaceCards");
if(cards){
cards.classList.remove("hidden");
}

const banner = document.getElementById("selectedClientBanner");
if(banner){
banner.classList.remove("hidden");
}

const safeClientName = clientName || "Selected client";
const bannerName = document.getElementById("selectedClientBannerName");
const bannerMeta = document.getElementById("selectedClientBannerMeta");
const detailsSummary = document.getElementById("clientDetailsCardSummary");
const folderSummary = document.getElementById("clientFolderCardSummary");
const paymentsSummary = document.getElementById("clientPaymentsCardSummary");
const audioSummary = document.getElementById("clientAudioCardSummary");

if(bannerName){
bannerName.textContent = safeClientName;
}

if(bannerMeta){
bannerMeta.textContent = `${safeClientName} ke liye jis module me kaam karna ho, us card par click kijiye.`;
}

if(detailsSummary){
detailsSummary.textContent = `${safeClientName} ka full profile, payment aur task details popup me dekhiye.`;
}

if(folderSummary){
folderSummary.textContent = `${safeClientName} ke folders, upload, share aur file actions popup me manage kijiye.`;
}

if(paymentsSummary){
paymentsSummary.textContent = `${safeClientName} ke payment entry aur QR share tools popup me open honge.`;
}

if(audioSummary){
audioSummary.textContent = `${safeClientName} ke liye recording aur linked PDF audio popup me handle kijiye.`;
}
}

function openClientWorkspaceModal(type){
if(document.documentElement){
document.documentElement.style.overflow = "";
}
const modalMap = {
details: "clientDetailsModal",
folder: "clientFolderModal",
payments: "clientPaymentsModal",
audio: "audioSectionModal"
};

const modalId = modalMap[type];
if(!modalId){
return;
}

const modal = document.getElementById(modalId);
if(!modal){
return;
}

modal.classList.remove("hidden");
document.body.style.overflow = "hidden";
}

function closeClientWorkspaceModal(modalId){
const modal = document.getElementById(modalId);
if(!modal){
return;
}

modal.classList.add("hidden");

const hasOpenModal = Array.from(document.querySelectorAll(".client-workspace-modal"))
.some(item => !item.classList.contains("hidden"));

if(!hasOpenModal){
document.body.style.overflow = "";
if(document.documentElement){
document.documentElement.style.overflow = "";
}
}
}

function closeAllClientWorkspaceModals(){
document.querySelectorAll(".client-workspace-modal").forEach(modal => {
modal.classList.add("hidden");
});
document.body.style.overflow = "";
if(document.documentElement){
document.documentElement.style.overflow = "";
}
}

function handleClientWorkspaceBackdrop(event, modalId){
if(event.target.id === modalId){
closeClientWorkspaceModal(modalId);
}
}

function buildClientPaymentsPanel(clientId, clientData, totalPay){
const clientLabel = clientData.displayName || clientData.fullName || "Client";
const paymentHistory = (clientData.payments || [])
.slice()
.sort((a, b) => {
const aTime = a?.date?.toDate ? a.date.toDate().getTime() : new Date(a?.date || 0).getTime();
const bTime = b?.date?.toDate ? b.date.toDate().getTime() : new Date(b?.date || 0).getTime();
return bTime - aTime;
})
.slice(0, 8)
.map(payment => {
const amount = Number(payment.amount || 0);
const mode = payment.mode || "Payment";
const dateValue = payment?.date?.toDate ? payment.date.toDate() : new Date(payment?.date || Date.now());
const dateLabel = Number.isNaN(dateValue.getTime()) ? "" : dateValue.toLocaleDateString();
return `
<div class="payment-request-item">
<div>
<strong>${mode}</strong>
<span>Rs ${amount}${dateLabel ? ` | ${dateLabel}` : ""}</span>
</div>
</div>
`;
})
.join("");

return `
<div class="client-payments-grid">
<div class="client-payments-block">
<h3>Payment Summary</h3>
<p class="client-payments-note"><strong>${clientLabel}</strong> ka total received amount aur latest entries yahan visible rahenge.</p>
<div class="payment-request-item">
<div>
<strong>Total Received</strong>
<span>Rs ${totalPay}</span>
</div>
</div>
${paymentHistory || `<p class="client-payments-note">Abhi tak koi payment history saved nahi hai.</p>`}
</div>

<div class="client-payments-block">
<h3>Add Payment</h3>
<div class="client-payments-toolbar">
<input type="number" id="newPaymentAmount" placeholder="Enter Amount">
<select id="paymentMode">
<option value="UPI">UPI</option>
<option value="Cash">Cash</option>
<option value="Bank Transfer">Bank Transfer</option>
<option value="Card">Card</option>
<option value="Other">Other</option>
</select>
<button onclick="addPayment('${clientId}')">Add Payment</button>
</div>
</div>

<div class="client-payments-block">
<h3>Share Payment QR</h3>
<p class="client-payments-note">Bank QR select karke direct share link banaiye. Client ko jo QR bhejna ho wahi yahan se send hoga.</p>
<div class="client-payments-toolbar dual">
<select id="paymentRequestMethod">
<option value="idfc">IDFC FIRST Bank QR</option>
<option value="kotak">Kotak Bank QR</option>
</select>
<button onclick="createPaymentRequest('${clientId}')">Create QR Share Link</button>
<button onclick="loadPaymentRequests('${clientId}')">Refresh QR Links</button>
</div>
<div id="paymentRequestStatus" class="payment-request-status"></div>
<div id="paymentRequestsList" class="payment-requests-list"></div>
</div>
</div>
`;
}

document.addEventListener("keydown", event => {
if(event.key === "Escape"){
closeAllClientWorkspaceModals();
}
});

function openClient(id){
currentClientId = id;
currentClientName = null;
currentSubFolder = null;
currentStorageViewToken += 1;
if(typeof resetAudioRecorderState === "function"){
resetAudioRecorderState();
}
showSection("client");

const filesList = document.getElementById("filesList");
if(filesList){
filesList.innerHTML = "Loading client folders...";
}

const mainFolderButtons = document.getElementById("mainFolderButtons");
if(mainFolderButtons){
const sortedFolders = ["Accounts", "Audio", "Horoscope", "MatchMaking", "Media"]
.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
mainFolderButtons.innerHTML = sortedFolders.map(folderName => `
<button onclick="loadFolder('${folderName}')">${folderName}</button>
`).join("");
}

const searchResults = document.getElementById("searchResults");
if(searchResults){
searchResults.innerHTML = "";
}

loadClient(id);

document.getElementById("folderSection").classList.remove("hidden");
updateClientWorkspaceCards("Selected client");
}

/* ================= CLIENT SEARCH ================= */

function searchClient(){
clearTimeout(clientSearchTimer);
clientSearchTimer = setTimeout(runClientSearch, 120);
}

async function runClientSearch(){
let text=document.getElementById("searchClient").value.toLowerCase().trim();
let results=document.getElementById("searchResults");
results.innerHTML="";

if(!text) return;

const clients = await getAllClientsCached();
const duplicateCounts = getClientDuplicateCounts(clients);
let matches = clients.filter(client=>
client.fullName && (
client.fullName.toLowerCase().includes(text) ||
formatClientDisplayName(client, duplicateCounts).toLowerCase().includes(text)
)
);

matches.sort((a,b)=> formatClientDisplayName(a, duplicateCounts).localeCompare(formatClientDisplayName(b, duplicateCounts)));
matches.slice(0, 20).forEach(match=>{
const displayName = formatClientDisplayName(match, duplicateCounts);
const meta = [match.city, match.state, match.phones?.[0] || match.mobile, match.email]
.filter(Boolean)
.join(" | ");
results.innerHTML += `
<button type="button" class="search-result-option" onclick="openClient('${match.id}')">
<strong>${clientEscape(displayName)}</strong>
<small>${clientEscape(meta || "Open client workspace")}</small>
</button>`;
});

if(matches.length===0){
results.innerHTML = `<div class="search-result-empty">No client found</div>`;
}
}

function resetClient(){
document.getElementById("searchClient").value="";
document.getElementById("searchResults").innerHTML="";
document.getElementById("clientDetails").innerHTML="";
document.getElementById("folderSection").classList.add("hidden");
document.getElementById("clientWorkspaceCards")?.classList.add("hidden");
document.getElementById("selectedClientBanner")?.classList.add("hidden");
const paymentPanel = document.getElementById("clientPaymentsPanel");
if(paymentPanel){
paymentPanel.innerHTML = "";
}
renderFolderPathBar("");
if(typeof resetAudioRecorderState === "function"){
resetAudioRecorderState();
}
closeAllClientWorkspaceModals();
}

function loadClient(id){

  currentClientId = id;  

  return db.collection("clients").doc(id).get().then(async doc=>{
    if(!doc.exists) return;

    let d = doc.data();
    const clients = await getAllClientsCached(true);
    const duplicateCounts = getClientDuplicateCounts(clients);
    const displayName = formatClientDisplayName(d, duplicateCounts);
    const storageClientFolderName = getClientStorageFolderName(d);
    currentClientName = storageClientFolderName || d.fullName || null;
    updateClientWorkspaceCards(displayName);

    let totalPay = 0;
    if(d.payments){
      d.payments.forEach(p=> totalPay += Number(p.amount));
    }

let html = `
<div class="card client-view client-profile-view">

<div class="client-header">
<h2>${displayName}</h2>

${d.photoURL ? `
<div style="margin-top:10px;margin-bottom:10px;">
<img src="${d.photoURL}" 
style="width:120px;height:120px;border-radius:8px;object-fit:cover;">
</div>
` : ""}

<div class="client-profile-actions">
  <button class="edit-btn" onclick="changeClientName('${id}')">
    Change Name
  </button>

  <button class="edit-btn" onclick="enableEdit('${id}')">
    Edit
  </button>

  <button 
    style="background:#ef4444;color:white;margin-left:8px;"
    onclick="deleteClient('${id}')">
    Delete
  </button>
</div>

</div>

<div class="client-photo-actions">
<input type="file" id="photoUpload" accept="image/*">

<button onclick="updatePhoto('${id}')">
Update Photo
</button>

<button onclick="deletePhoto('${id}')" 
style="background:#ef4444;color:white;margin-left:5px;">
Delete Photo
</button>
</div>


<div class="client-details client-profile-grid">
${d.email ? `<p><b>Email 1:</b> ${d.email}</p>` : ""}
${d.email2 ? `<p><b>Email 2:</b> ${d.email2}</p>` : ""}
${d.phones?.[0] ? `<p><b>Phone 1:</b> ${d.phones[0]}</p>` : ""}
${d.phones?.[1] ? `<p><b>Phone 2:</b> ${d.phones[1]}</p>` : ""}
${d.phones?.[2] ? `<p><b>Phone 3:</b> ${d.phones[2]}</p>` : ""}
${d.city ? `<p><b>City:</b> ${d.city}</p>` : ""}
${d.state ? `<p><b>State:</b> ${d.state}</p>` : ""}
${d.country ? `<p><b>Country:</b> ${d.country}</p>` : ""}

${
d.birthday
? `<p><b>Date of Birth:</b> ${(d.birthday.toDate ? d.birthday.toDate() : new Date(d.birthday)).toLocaleDateString()}</p>`
: ""
}
${d.service ? `<p><b>Service:</b> ${d.service}</p>` : ""}
${d.category ? `<p><b>Category:</b> ${d.category}</p>` : ""}
${d.referredBy ? `<p><b>Referred By:</b> ${d.referredBy}</p>` : ""}

${d.relativeName ? `<p><b>Relative Name:</b> ${d.relativeName}</p>` : ""}
${d.relation ? `<p><b>Relation:</b> ${d.relation}</p>` : ""}
${d.relativePhone ? `<p><b>Relative Phone:</b> ${d.relativePhone}</p>` : ""}

<p><b>Total Payment:</b> ₹${totalPay}</p>

<p><b>Number of Readings:</b> ${d.readings || 0}</p>

<div class="client-inline-tool">
<input type="number" id="newReadingCount" placeholder="Add Readings">
<button onclick="addReading('${id}')">Add Reading</button>
</div>

${d.notes ? `<p><b>Notes:</b> ${d.notes}</p>` : ""}

</div>

<hr>
<h3>Client Tasks</h3>

<div id="clientTasks">
Loading tasks...
</div>

</div>
`;

document.getElementById("clientDetails").innerHTML = html;
const paymentPanel = document.getElementById("clientPaymentsPanel");
if(paymentPanel){
paymentPanel.innerHTML = buildClientPaymentsPanel(id, { ...d, displayName }, totalPay);
}

currentSubFolder = null;
renderFolderPathBar("");
document.getElementById("folderSelect").value = "Horoscope";
if(typeof handleUploadFolderChange === "function"){
handleUploadFolderChange();
}
ensureClientStandardFolders(currentClientName).catch(error => console.warn("Standard folder ensure skipped", error));
loadClientFolderButtons(currentClientName);
if(typeof buildClientFolderTree === "function"){
buildClientFolderTree(currentClientName);
}
if(typeof loadSharePortalControls === "function"){
loadSharePortalControls(currentClientName).catch(error => console.warn("Share controls load skipped", error));
}
loadFolder("Horoscope");
loadClientTasks(id);
if(typeof loadAudioList === "function"){
loadAudioList();
}
loadPaymentRequests(id);

});
}

function loadClientMatchReports(clientName){
const container = document.getElementById("clientMatchReports");
if(!container || !clientName) return;
container.innerHTML = "Loading linked reports...";

db.collection("matchMakingReports")
.where("linkedClientName", "==", clientName)
.get()
.then(snapshot=>{
  if(snapshot.empty){
    container.innerHTML = `<div class="kundli-report-box"><h4>No linked match reports</h4><p>Is client ke naam se abhi koi saved match making report linked nahi hai.</p></div>`;
    return;
  }

  let html = "";
  const reports = snapshot.docs.sort((a, b)=>{
    const aTime = a.data().createdAt?.toDate ? a.data().createdAt.toDate().getTime() : 0;
    const bTime = b.data().createdAt?.toDate ? b.data().createdAt.toDate().getTime() : 0;
    return bTime - aTime;
  }).slice(0, 10);

  reports.forEach(doc=>{
    const report = doc.data();
    html += `
    <div class="kundli-report-box history-item">
      <h4>${report.data?.partnerA?.name || "Partner A"} & ${report.data?.partnerB?.name || "Partner B"}</h4>
      <p><strong>Verdict:</strong> ${report.summary?.verdict || "-"}</p>
      <p><strong>Compatibility:</strong> ${report.summary?.compatibility || "-"}%</p>
      <div class="history-actions">
        <button type="button" onclick="showSection('match-making'); openSavedMatchMakingReport('${doc.id}')">Open Report</button>
        <button type="button" onclick="showSection('match-making'); loadSavedMatchMakingDraftFromDb('${doc.id}')">Load In Form</button>
      </div>
    </div>`;
  });
  container.innerHTML = html;
})
.catch(error=>{
  console.error("Unable to load client match reports", error);
  container.innerHTML = `<div class="kundli-report-box"><h4>Match reports unavailable</h4><p>Linked match reports abhi load nahi ho pa rahe.</p></div>`;
});
}

function enableEdit(id){

db.collection("clients").doc(id).get().then(doc=>{

let d = doc.data();


let formattedDOB = "";

if(d.birthday){

let dob = d.birthday.toDate ? d.birthday.toDate() : new Date(d.birthday);

formattedDOB =
("0"+dob.getDate()).slice(-2) + "-" +
("0"+(dob.getMonth()+1)).slice(-2) + "-" +
dob.getFullYear();

}

document.getElementById("clientDetails").innerHTML = `
<div class="card">
<h2>Edit Client</h2>

<div class="form-group">
<label>Client Name</label>
<input id="editFullName" value="${getClientDisplayNameParts(d).baseName}">
</div>

<div class="form-group">
<label>Email 1</label>
<input id="editEmail1" value="${d.email||""}">
</div>

<div class="form-group">
<label>Email 2</label>
<input id="editEmail2" value="${d.email2||""}">
</div>

<div class="form-group">
<label>Phone 1</label>
<input id="editPhone1" value="${d.phones?.[0]||""}">
</div>

<div class="form-group">
<label>Phone 2</label>
<input id="editPhone2" value="${d.phones?.[1]||""}">
</div>

<div class="form-group">
<label>Phone 3</label>
<input id="editPhone3" value="${d.phones?.[2]||""}">
</div>

<div class="form-group">
<label>City</label>
<input id="editCity" value="${d.city||""}">
</div>

<div class="form-group">
<label>State</label>
<input id="editState" value="${d.state||""}">
</div>

<div class="form-group">
<label>Country</label>
<input id="editCountry" value="${d.country||""}">
</div>

<div class="form-group">
<label>Service</label>
<input id="editService" value="${d.service||""}">
</div>

<div class="form-group">
<label>Category</label>
<select id="editCategory">
<option value="">Select Category</option>

<option value="Premium" ${d.category==="Premium"?"selected":""}>
Premium
</option>

<option value="Standard" ${d.category==="Standard"?"selected":""}>
Standard
</option>

<option value="Discounted" ${d.category==="Discounted"?"selected":""}>
Discounted
</option>

<option value="Free of Cost (FOC)" ${d.category==="Free of Cost (FOC)"?"selected":""}>
Free of Cost (FOC)
</option>

</select>
</div>

<div class="form-group">
<label>Referred By</label>
<input id="editReferredBy" value="${d.referredBy||""}">
</div>

<div class="form-group">
<label>Relative Name</label>
<input id="editRelativeName" value="${d.relativeName||""}">
</div>

<div class="form-group">
<label>Relation</label>
<input id="editRelation" value="${d.relation||""}">
</div>

<div class="form-group">
<label>Relative Phone</label>
<input id="editRelativePhone" value="${d.relativePhone||""}">
</div>

<div class="form-group">
<label>Date of Birth (DD-MM-YYYY)</label>
<input id="editBirthday" value="${formattedDOB}">
</div>

<div class="form-group">
<label>Notes</label>
<textarea id="editNotes">${d.notes||""}</textarea>
</div>

<br>
<button onclick="runSingleAction('client-save-${id}', event, () => saveEdit('${id}'))">Save</button>
<button onclick="loadClient('${id}')">Cancel</button>

</div>
`;

});
}

async function changeClientName(id){
if(window.astroActionLocks?.[`client-name-${id}`]){
return;
}
window.astroActionLocks = window.astroActionLocks || {};
window.astroActionLocks[`client-name-${id}`] = true;
try{
const clientDoc = await db.collection("clients").doc(id).get();
if(!clientDoc.exists){
alert("Client record nahi mila.");
return;
}

const data = clientDoc.data() || {};
const currentName = getClientDisplayNameParts(data).baseName;
const newName = (prompt("New client name enter kijiye", currentName) || "").trim().replace(/\s+/g, " ");

if(!newName){
return;
}

const storageFolderName = getClientStorageFolderName(data);
const updatePayload = {
fullName:newName,
nameUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()
};

if(storageFolderName){
updatePayload.folderSafeName = storageFolderName;
}

await db.collection("clients").doc(id).set(updatePayload, { merge:true });
await logAuditEvent("client.name.updated", {
clientId:id,
clientName:newName,
targetType:"client",
targetPath:`clients/${id}`,
metadata:{
oldName:data.fullName || "",
newName,
storageFolderName:storageFolderName || ""
}
});

invalidateClientsCache();
currentClientId = id;
currentClientName = storageFolderName || newName;
alert("Client name updated successfully");
loadClient(id);
loadDashboard(true);
}catch(error){
console.error("Unable to change client name", error);
alert("Client name update nahi ho pa raha.");
}finally{
window.astroActionLocks[`client-name-${id}`] = false;
}
}

async function saveEdit(id){
if(window.astroActionLocks?.[`client-save-${id}`]){
return;
}
window.astroActionLocks = window.astroActionLocks || {};
window.astroActionLocks[`client-save-${id}`] = true;

const dobInput = (document.getElementById("editBirthday").value || "").trim();
const editedFullName = (document.getElementById("editFullName").value || "").trim();

if(!editedFullName){
alert("Client name blank nahi ho sakta.");
window.astroActionLocks[`client-save-${id}`] = false;
return;
}

const updatePayload = {
fullName: editedFullName,
email: document.getElementById("editEmail1").value,
email2: document.getElementById("editEmail2").value,
phones: [
document.getElementById("editPhone1").value,
document.getElementById("editPhone2").value,
document.getElementById("editPhone3").value
],
city: document.getElementById("editCity").value,
state: document.getElementById("editState").value,
country: document.getElementById("editCountry").value,
notes: document.getElementById("editNotes").value,
service: document.getElementById("editService").value,
category: document.getElementById("editCategory").value,
referredBy: document.getElementById("editReferredBy").value,
relativeName: document.getElementById("editRelativeName").value,
relation: document.getElementById("editRelation").value,
relativePhone: document.getElementById("editRelativePhone").value
};

if(dobInput){
const normalizedDob = dobInput.includes("/") ? dobInput.replace(/\//g, "-") : dobInput;
const parts = normalizedDob.split("-");
if(parts.length === 3){
const day = Number(parts[0]);
const month = Number(parts[1]);
const year = Number(parts[2]);
const isoDate = new Date(year, month - 1, day);
if(!Number.isNaN(isoDate.getTime()) && day >= 1 && day <= 31 && month >= 1 && month <= 12){
updatePayload.birthday = isoDate;
}else{
alert("Date of Birth format invalid. Use DD-MM-YYYY.");
window.astroActionLocks[`client-save-${id}`] = false;
return;
}
}else{
alert("Date of Birth format invalid. Use DD-MM-YYYY.");
window.astroActionLocks[`client-save-${id}`] = false;
return;
}
}

try{
const existingDoc = await db.collection("clients").doc(id).get();
const existingData = existingDoc.exists ? existingDoc.data() : {};
const storageFolderName = getClientStorageFolderName(existingData);
if(storageFolderName){
updatePayload.folderSafeName = storageFolderName;
}
await db.collection("clients").doc(id).set(updatePayload, { merge: true });
await logAuditEvent("client.updated", {
clientId:id,
clientName:currentClientName,
targetType:"client",
targetPath:`clients/${id}`,
metadata:{ fields:Object.keys(updatePayload) }
});
invalidateClientsCache();
await getAllClientsCached(true);
currentClientId = id;
currentClientName = getClientStorageFolderName({ ...existingData, ...updatePayload }) || updatePayload.fullName;
alert("Client details updated successfully");
await loadClient(id);
if(typeof loadDashboard === "function"){
loadDashboard(true);
}
const searchInput = document.getElementById("searchClient");
if(searchInput && searchInput.value.trim()){
runClientSearch();
}
}catch(error){
console.error("Unable to save client edit", error);
alert("Client details update nahi ho pa rahe.");
}finally{
window.astroActionLocks[`client-save-${id}`] = false;
}
}

function addPayment(id){

let amount = parseInt(document.getElementById("newPaymentAmount").value);
let mode = document.getElementById("paymentMode").value;

if(!amount){
alert("Enter payment amount");
return;
}

db.collection("clients").doc(id).update({
payments: firebase.firestore.FieldValue.arrayUnion({
amount: amount,
mode: mode,
date: new Date()
})
}).then(()=>{
logAuditEvent("client.payment.recorded", {
clientId:id,
targetType:"client",
targetPath:`clients/${id}`,
metadata:{ amount, mode }
});
invalidateClientsCache();

document.getElementById("newPaymentAmount").value="";

loadClient(id);
loadDashboard(true);

});

}

function generatePaymentToken(length = 36){
const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
let token = "";
for(let i = 0; i < length; i++){
token += chars.charAt(Math.floor(Math.random() * chars.length));
}
return token;
}

async function createPaymentRequest(id){
const status = document.getElementById("paymentRequestStatus");
const methodInput = document.getElementById("paymentRequestMethod");
const paymentMethod = methodInput?.value || "idfc";

try{
if(status){
status.textContent = "Creating QR share link...";
}
const doc = await db.collection("clients").doc(id).get();
if(!doc.exists){
alert("Client not found");
return;
}
const client = doc.data();
const token = generatePaymentToken();
const requestRef = await db.collection("paymentRequests").add({
clientId: id,
clientName: client.fullName || "",
clientPhone: client.phones?.[0] || "",
clientEmail: client.email || "",
amount: 0,
currency: "INR",
description: "Payment QR",
paymentMethod,
token,
status: "qr-shared",
qrOnly: true,
createdAt: firebase.firestore.FieldValue.serverTimestamp(),
updatedAt: firebase.firestore.FieldValue.serverTimestamp()
});
await logAuditEvent("payment.qr.created", {
clientId:id,
clientName:client.fullName || "",
targetType:"paymentRequest",
targetPath:`paymentRequests/${requestRef.id}`,
metadata:{ paymentMethod, qrOnly:true }
});
const link = `${window.location.origin}/payment.html?token=${encodeURIComponent(token)}`;
if(status){
const qrLabel = paymentMethod === "kotak" ? "Kotak Bank QR" : "IDFC FIRST Bank QR";
status.innerHTML = `
<div class="payment-link-box">
<strong>QR share link ready (${qrLabel}):</strong>
<a href="${link}" target="_blank">${link}</a>
<div class="file-action-group">
<button type="button" onclick="navigator.clipboard.writeText('${link}').then(()=>notify('Payment link copied', 'success'))">Copy Link</button>
<button type="button" onclick="sharePaymentLinkWhatsApp('${id}', '${requestRef.id}')">WhatsApp</button>
</div>
</div>
`;
}
loadPaymentRequests(id);
}catch(error){
console.error("Create payment request error", error);
if(status){
status.textContent = "QR share link create nahi ho pa raha.";
}
}
}

async function loadPaymentRequests(id){
const list = document.getElementById("paymentRequestsList");
if(!list) return;
list.innerHTML = "Loading payment links...";

try{
const snapshot = await db.collection("paymentRequests")
.where("clientId", "==", id)
.get();

const requests = snapshot.docs
.map(doc => ({ id: doc.id, ...doc.data() }))
.sort((a, b) => {
const aTime = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
const bTime = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
return bTime - aTime;
})
.slice(0, 8);

if(!requests.length){
list.innerHTML = `<p class="subtitle">No QR share links yet.</p>`;
return;
}

list.innerHTML = requests.map(request => {
const link = `${window.location.origin}/payment.html?token=${encodeURIComponent(request.token || "")}`;
const qrLabel = request.paymentMethod === "kotak" ? "Kotak QR" : "IDFC QR";
const statusText = request.status === "paid" ? `Paid | Txn: ${request.transactionId || "-"}` : "QR shared";
return `
<div class="payment-request-item">
<div>
<strong>${qrLabel}</strong>
<span>${statusText}</span>
</div>
<div class="file-action-group">
<a href="${link}" target="_blank">Open</a>
<button type="button" onclick="navigator.clipboard.writeText('${link}').then(()=>notify('Payment link copied', 'success'))">Copy</button>
</div>
</div>
`;
}).join("");
}catch(error){
console.error("Load payment requests error", error);
list.innerHTML = "QR links load nahi ho pa rahe.";
}
}

async function sharePaymentLinkWhatsApp(clientId, requestId){
try{
const [clientDoc, requestDoc] = await Promise.all([
db.collection("clients").doc(clientId).get(),
db.collection("paymentRequests").doc(requestId).get()
]);
const client = clientDoc.data() || {};
const request = requestDoc.data() || {};
const phone = client.phones?.[0] || "";
if(!phone){
alert("Client phone number not found.");
return;
}
const link = `${window.location.origin}/payment.html?token=${encodeURIComponent(request.token || "")}`;
const firstName = String(client.fullName || "").trim().split(/\s+/)[0] || "Ji";
const qrLabel = request.paymentMethod === "kotak" ? "Kotak Bank QR" : "IDFC FIRST Bank QR";
const message = `Namaskar ${firstName} Ji,\n\nPlease use this payment QR:\n${qrLabel}\n\n${link}\n\nThank You.`;
window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, "_blank");
}catch(error){
console.error("Share payment link error", error);
alert("Unable to share payment link.");
}
}

/* ================= CLIENT FOLDER SYSTEM CLEAN ================= */


