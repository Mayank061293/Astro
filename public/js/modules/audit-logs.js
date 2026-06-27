let auditLogCache = [];
let auditLogLoadedAt = 0;

function formatAuditTime(value){
const date = parseAppDate(value);
if(!date){
return "-";
}
return date.toLocaleString("en-IN", {
day:"2-digit",
month:"short",
year:"numeric",
hour:"2-digit",
minute:"2-digit"
});
}

function stringifyAuditDetails(metadata){
if(!metadata || typeof metadata !== "object"){
return "";
}

return Object.entries(metadata)
.slice(0, 6)
.map(([key, value]) => {
const display = typeof value === "object" ? JSON.stringify(value) : String(value ?? "");
return `${key}: ${display}`;
})
.join(" | ");
}

function escapeAuditHtml(value){
return String(value || "")
.replace(/&/g, "&amp;")
.replace(/</g, "&lt;")
.replace(/>/g, "&gt;")
.replace(/"/g, "&quot;")
.replace(/'/g, "&#39;");
}

function populateAuditActionFilter(logs){
const select = document.getElementById("auditActionFilter");
if(!select){
return;
}

const current = select.value;
const actions = Array.from(new Set(logs.map(log => log.action).filter(Boolean)))
.sort((a, b) => a.localeCompare(b));

select.innerHTML = `<option value="">All actions</option>` + actions
.map(action => `<option value="${escapeAuditHtml(action)}">${escapeAuditHtml(action)}</option>`)
.join("");

if(actions.includes(current)){
select.value = current;
}
}

function getFilteredAuditLogs(){
const search = (document.getElementById("auditSearch")?.value || "").trim().toLowerCase();
const actionFilter = document.getElementById("auditActionFilter")?.value || "";

return auditLogCache.filter(log => {
if(actionFilter && log.action !== actionFilter){
return false;
}

if(!search){
return true;
}

const haystack = [
log.action,
log.actorEmail,
log.clientName,
log.clientId,
log.targetType,
log.targetPath,
stringifyAuditDetails(log.metadata)
].join(" ").toLowerCase();

return haystack.includes(search);
});
}

function renderAuditLogs(){
const body = document.getElementById("auditLogBody");
const summary = document.getElementById("auditSummary");
if(!body){
return;
}

const filtered = getFilteredAuditLogs();

if(summary){
summary.textContent = `${filtered.length} visible logs out of ${auditLogCache.length}. Last loaded ${auditLogLoadedAt ? new Date(auditLogLoadedAt).toLocaleTimeString("en-IN") : "-"}.`;
}

if(!filtered.length){
body.innerHTML = `<tr><td colspan="6">No audit logs found.</td></tr>`;
return;
}

body.innerHTML = filtered.map(log => `
<tr>
<td>${escapeAuditHtml(formatAuditTime(log.createdAt))}</td>
<td><span class="audit-action-pill">${escapeAuditHtml(log.action)}</span></td>
<td>
  <strong>${escapeAuditHtml(log.clientName || "-")}</strong>
  <small>${escapeAuditHtml(log.clientId || "")}</small>
</td>
<td>
  <strong>${escapeAuditHtml(log.targetType || "-")}</strong>
  <small title="${escapeAuditHtml(log.targetPath || "")}">${escapeAuditHtml(log.targetPath || "-")}</small>
</td>
<td>${escapeAuditHtml(log.actorEmail || log.actorUid || "-")}</td>
<td>${escapeAuditHtml(stringifyAuditDetails(log.metadata) || "-")}</td>
</tr>
`).join("");
}

async function loadAuditLogs(){
const body = document.getElementById("auditLogBody");
const summary = document.getElementById("auditSummary");
const limit = Number(document.getElementById("auditLimit")?.value || 100);

if(body){
body.innerHTML = `<tr><td colspan="6">Loading audit logs...</td></tr>`;
}
if(summary){
summary.textContent = "Loading latest activity...";
}

try{
const snapshot = await db.collection("auditLogs")
.orderBy("createdAt", "desc")
.limit(limit)
.get();

auditLogCache = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
auditLogLoadedAt = Date.now();
populateAuditActionFilter(auditLogCache);
renderAuditLogs();
}catch(error){
console.error("Unable to load audit logs", error);
if(body){
body.innerHTML = `<tr><td colspan="6">Audit logs load nahi ho pa rahe.</td></tr>`;
}
if(summary){
summary.textContent = "Audit logs unavailable.";
}
}
}
