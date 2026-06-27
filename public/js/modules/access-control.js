const ACCESS_ROLE_DESCRIPTIONS = {
owner:"Full workspace control including deletes, audit logs, accounts, and settings.",
admin:"Daily operations, client/file management, reports, accounts, and audit review.",
accountant:"Accounts, invoices, reports, and audit review without client/file deletion.",
assistant:"Client and file operations support without accounts/audit administration."
};

function getCurrentRolePermissions(){
const permissions = ROLE_PERMISSIONS[currentAdminRole] || [];
return permissions.includes("*") ? ["All permissions"] : permissions;
}

function renderAccessControl(){
const container = document.getElementById("accessControlSummary");
if(!container){
return;
}

const profile = window.currentAdminUser || {};
const role = currentAdminRole || profile.role || "owner";
const permissions = getCurrentRolePermissions();

container.innerHTML = `
<div class="access-role-card primary">
  <span>Current User</span>
  <strong>${escapeAccessHtml(profile.displayName || "Bharat Patni")}</strong>
  <small>${escapeAccessHtml(profile.email || auth.currentUser?.email || "-")}</small>
</div>
<div class="access-role-card">
  <span>Active Role</span>
  <strong>${escapeAccessHtml(formatAccessRole(role))}</strong>
  <small>${escapeAccessHtml(ACCESS_ROLE_DESCRIPTIONS[role] || ACCESS_ROLE_DESCRIPTIONS.owner)}</small>
</div>
<div class="access-role-card permissions">
  <span>Permissions</span>
  <strong>${permissions.length}</strong>
  <small>${permissions.map(escapeAccessHtml).join(" | ")}</small>
</div>
<div class="access-role-card">
  <span>Profile Source</span>
  <strong>${profile.status ? "Saved" : "Fallback"}</strong>
  <small>${profile.status ? "Profile loaded from adminUsers collection." : "No saved profile found; owner fallback is active."}</small>
</div>
`;

const management = document.getElementById("adminUserManagement");
if(management){
management.classList.toggle("hidden", role !== "owner");
}

if(role === "owner"){
loadAdminUsers();
}
}

function formatAccessRole(role){
return String(role || "owner").replace(/\b\w/g, letter => letter.toUpperCase());
}

function escapeAccessHtml(value){
return String(value || "")
.replace(/&/g, "&amp;")
.replace(/</g, "&lt;")
.replace(/>/g, "&gt;")
.replace(/"/g, "&quot;")
.replace(/'/g, "&#39;");
}

async function initializeCurrentAdminProfile(){
const user = auth.currentUser;
if(!user){
alert("Admin session missing.");
return;
}

async function loadAdminUsers(){
const list = document.getElementById("adminUsersList");
if(!list){
return;
}

if(!hasPermission("*")){
list.innerHTML = "Role management owner ke liye available hai.";
return;
}

list.innerHTML = "Loading admin users...";

try{
const snapshot = await db.collection("adminUsers")
.orderBy("displayName")
.get();

if(snapshot.empty){
list.innerHTML = `<p class="subtitle">No saved admin profiles yet.</p>`;
return;
}

list.innerHTML = snapshot.docs.map(doc => {
const user = doc.data() || {};
const isSelf = doc.id === auth.currentUser?.uid;
return `
<div class="admin-user-row">
  <div>
    <strong>${escapeAccessHtml(user.displayName || user.email || doc.id)}</strong>
    <small>${escapeAccessHtml(user.email || "-")} | UID: ${escapeAccessHtml(doc.id)}</small>
  </div>
  <div class="admin-user-actions">
    <select onchange="updateAdminUserRole('${escapeAccessHtml(doc.id)}', this.value)" ${isSelf ? "disabled" : ""}>
      ${["assistant", "accountant", "admin", "owner"].map(role => `
        <option value="${role}" ${user.role === role ? "selected" : ""}>${formatAccessRole(role)}</option>
      `).join("")}
    </select>
    <span class="audit-action-pill">${escapeAccessHtml(user.status || "active")}</span>
  </div>
</div>
`;
}).join("");
}catch(error){
console.error("Unable to load admin users", error);
list.innerHTML = "Admin users load nahi ho pa rahe. Pehle apna owner profile initialize kijiye.";
}
}

async function saveAdminUserProfile(){
if(!hasPermission("*")){
alert("Sirf owner admin roles save kar sakta hai.");
return;
}

const uid = (document.getElementById("adminUserUid")?.value || "").trim();
const email = (document.getElementById("adminUserEmail")?.value || "").trim();
const displayName = (document.getElementById("adminUserName")?.value || "").trim();
const role = (document.getElementById("adminUserRole")?.value || "assistant").trim();

if(!uid || uid.length < 8){
alert("Valid Firebase Auth UID enter kijiye.");
return;
}

try{
await db.collection("adminUsers").doc(uid).set({
uid,
email,
displayName:displayName || email || uid,
role,
status:"active",
updatedAt:firebase.firestore.FieldValue.serverTimestamp(),
createdAt:firebase.firestore.FieldValue.serverTimestamp()
}, { merge:true });

await logAuditEvent("admin.profile.saved", {
targetType:"adminUser",
targetPath:`adminUsers/${uid}`,
metadata:{ email, displayName, role }
});

document.getElementById("adminUserUid").value = "";
document.getElementById("adminUserEmail").value = "";
document.getElementById("adminUserName").value = "";
alert("Admin role profile saved.");
loadAdminUsers();
}catch(error){
console.error("Unable to save admin user", error);
alert("Admin role save nahi ho pa raha.");
}
}

async function updateAdminUserRole(uid, role){
if(!hasPermission("*")){
alert("Sirf owner admin roles update kar sakta hai.");
return;
}

try{
await db.collection("adminUsers").doc(uid).set({
uid,
role,
status:"active",
updatedAt:firebase.firestore.FieldValue.serverTimestamp()
}, { merge:true });

await logAuditEvent("admin.role.updated", {
targetType:"adminUser",
targetPath:`adminUsers/${uid}`,
metadata:{ role }
});

alert("Admin role updated.");
loadAdminUsers();
}catch(error){
console.error("Unable to update admin role", error);
alert("Admin role update nahi ho pa raha.");
}
}

try{
const displayName = window.currentAdminUser?.displayName || user.displayName || "Bharat Patni";
await db.collection("adminUsers").doc(user.uid).set({
uid:user.uid,
email:user.email || "",
displayName,
role:currentAdminRole || "owner",
status:"active",
createdAt:firebase.firestore.FieldValue.serverTimestamp(),
updatedAt:firebase.firestore.FieldValue.serverTimestamp()
}, { merge:true });

await loadAdminProfile(user);
if(typeof applyAdminProfileUi === "function"){
applyAdminProfileUi();
}
renderAccessControl();
await logAuditEvent("admin.profile.initialized", {
targetType:"adminUser",
targetPath:`adminUsers/${user.uid}`,
metadata:{ role:currentAdminRole }
});
alert("Admin profile initialized successfully.");
}catch(error){
console.error("Unable to initialize admin profile", error);
alert("Admin profile initialize nahi ho pa raha.");
}
}
