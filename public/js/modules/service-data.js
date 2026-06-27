function escapeServiceDataHtml(value){
return String(value ?? "")
.replace(/&/g, "&amp;")
.replace(/</g, "&lt;")
.replace(/>/g, "&gt;")
.replace(/"/g, "&quot;")
.replace(/'/g, "&#39;");
}

function formatServiceDataDate(value){
const date = typeof parseAppDate === "function" ? parseAppDate(value) : (value?.toDate ? value.toDate() : new Date(value));
if(!date || Number.isNaN(date.getTime())) return "";
return date.toLocaleString("en-IN", {
day:"2-digit",
month:"short",
year:"numeric",
hour:"2-digit",
minute:"2-digit"
});
}

function getServiceDataRange(type){
const now = new Date();
let startDate = null;
let endDate = now;

if(type === "7days"){
startDate = new Date();
startDate.setDate(now.getDate() - 7);
}

if(type === "month"){
startDate = new Date(now.getFullYear(), now.getMonth(), 1);
}

if(type === "year"){
startDate = new Date(now.getFullYear(), 0, 1);
}

if(type === "custom"){
const start = document.getElementById("serviceStartDate")?.value;
const end = document.getElementById("serviceEndDate")?.value;
if(!start || !end){
alert("Please select both dates");
return null;
}
startDate = new Date(start);
endDate = new Date(end);
endDate.setHours(23, 59, 59, 999);
}

if(type === "all"){
startDate = null;
endDate = null;
}

return { startDate, endDate };
}

function summarizeConsultationPersons(persons){
if(!Array.isArray(persons) || !persons.length) return "";
return persons.map((person, index) => {
const bits = [
person.name,
person.dob,
person.tob,
person.birthPlace,
person.question
].filter(Boolean);
return `${index + 1}. ${bits.join(" | ")}`;
}).join(" ; ");
}

function summarizeMatchmaking(details){
if(!details) return "";
const boy = details.boy || {};
const girl = details.girl || {};
const bits = [
boy.name ? `Boy: ${boy.name}` : "",
boy.dob ? `Boy DOB: ${boy.dob}` : "",
girl.name ? `Girl: ${girl.name}` : "",
girl.dob ? `Girl DOB: ${girl.dob}` : "",
details.question ? `Question: ${details.question}` : ""
].filter(Boolean);
return bits.join(" | ");
}

async function loadServiceData(type = "month"){
const tbody = document.querySelector("#serviceDataTable tbody");
if(!tbody) return;

const range = getServiceDataRange(type);
if(!range) return;

tbody.innerHTML = `<tr><td colspan="11">Loading...</td></tr>`;

try{
const snapshot = await db.collection("serviceRequests").get();
const rows = snapshot.docs
.map(doc => ({ id: doc.id, ...doc.data() }))
.filter(item => {
const created = typeof parseAppDate === "function" ? parseAppDate(item.createdAt) : (item.createdAt?.toDate ? item.createdAt.toDate() : null);
if(!created) return false;
if(range.startDate && created < range.startDate) return false;
if(range.endDate && created > range.endDate) return false;
return true;
})
.sort((a, b) => {
const ad = parseAppDate(a.createdAt)?.getTime() || 0;
const bd = parseAppDate(b.createdAt)?.getTime() || 0;
return bd - ad;
});

if(!rows.length){
tbody.innerHTML = `<tr><td colspan="11">No service request entries found.</td></tr>`;
return;
}

tbody.innerHTML = rows.map(item => `
<tr>
<td>${escapeServiceDataHtml(formatServiceDataDate(item.createdAt))}</td>
<td>${escapeServiceDataHtml(item.clientName)}</td>
<td>${escapeServiceDataHtml(item.clientPhone)}</td>
<td>${escapeServiceDataHtml(item.clientEmail)}</td>
<td>${escapeServiceDataHtml(item.serviceType || item.serviceMode)}</td>
<td>${escapeServiceDataHtml(item.status)}</td>
<td>${escapeServiceDataHtml(item.paymentStatus)}</td>
<td>${escapeServiceDataHtml(item.matchedClientId)}</td>
<td>${escapeServiceDataHtml(summarizeConsultationPersons(item.consultationPersons))}</td>
<td>${escapeServiceDataHtml(summarizeMatchmaking(item.matchmakingDetails))}</td>
<td>${escapeServiceDataHtml(item.notes)}</td>
</tr>
`).join("");
}catch(error){
console.error("Service data load failed", error);
tbody.innerHTML = `<tr><td colspan="11">Service data load nahi ho pa raha.</td></tr>`;
}
}
