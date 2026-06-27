const astroFirebaseConfig = {
apiKey:"AIzaSyD106wvdrJI0PKO93UOWCLRg94pck9O7EU",
authDomain:"astrology-automation.firebaseapp.com",
projectId:"astrology-automation",
storageBucket:"astrology-automation.firebasestorage.app",
messagingSenderId:"121376511405",
appId:"1:121376511405:web:f78dbff52d26b22640fd24"
};

if(!firebase.apps.length){
firebase.initializeApp(astroFirebaseConfig);
}

const db=firebase.firestore();
const storage=firebase.storage();
const auth=firebase.auth();

window.currentAdminUser = null;
let currentAdminRole = "owner";

const ROLE_PERMISSIONS = {
owner: ["*"],
admin: ["clients:write", "files:write", "files:delete", "reports:write", "audit:read", "accounts:write", "settings:write"],
accountant: ["clients:read", "reports:read", "audit:read", "accounts:write"],
assistant: ["clients:write", "files:write", "reports:read"]
};

function normalizeAdminRole(role){
const cleanRole = String(role || "").trim().toLowerCase();
return ROLE_PERMISSIONS[cleanRole] ? cleanRole : "owner";
}

async function loadAdminProfile(user){
const fallbackProfile = {
uid:user.uid,
email:user.email || "",
displayName:user.displayName || "Bharat Patni",
role:"owner"
};

try{
const doc = await db.collection("adminUsers").doc(user.uid).get();
if(!doc.exists){
window.currentAdminUser = fallbackProfile;
currentAdminRole = fallbackProfile.role;
return window.currentAdminUser;
}

const data = doc.data() || {};
window.currentAdminUser = {
...fallbackProfile,
displayName:data.displayName || fallbackProfile.displayName,
role:normalizeAdminRole(data.role),
status:data.status || "active"
};
currentAdminRole = window.currentAdminUser.role;
return window.currentAdminUser;
}catch(error){
console.warn("Admin profile unavailable, using owner fallback", error);
window.currentAdminUser = fallbackProfile;
currentAdminRole = fallbackProfile.role;
return window.currentAdminUser;
}
}

function hasPermission(permission){
const permissions = ROLE_PERMISSIONS[currentAdminRole] || [];
return permissions.includes("*") || permissions.includes(permission);
}

function requirePermission(permission, message = "Aapke role me ye action allowed nahi hai."){
if(hasPermission(permission)){
return true;
}
if(typeof notify === "function"){
notify(message, "warning");
}else{
alert(message);
}
return false;
}

function requireAdminAuth(){
const loader = document.getElementById("authLoading");
auth.onAuthStateChanged(async user=>{
if(!user){
window.location.replace("index.html");
return;
}
const adminProfile = await loadAdminProfile(user);
window.astroAuthReady = true;
if(loader){
loader.classList.add("hidden");
}
window.dispatchEvent(new CustomEvent("astro-auth-ready", { detail:adminProfile }));
});
}

if(document.body?.id === "mainBody"){
requireAdminAuth();
}

let currentClientId=null;
let currentSubFolder = null;
let currentClientName = null;
let currentStorageViewToken = 0;
let editMode=false;
let selectedClientId = null;

let bulkClients = [];
let clientsCache = null;
let clientsCacheLoadedAt = 0;
let clientsCachePromise = null;
let clientSearchTimer = null;

const CLIENT_CACHE_TTL = 5 * 60 * 1000;

function parseAppDate(value){
if(!value) return null;
if(value.toDate) return value.toDate();
const parsed = new Date(value);
return Number.isNaN(parsed.getTime()) ? null : parsed;
}

async function getAllClientsCached(forceRefresh = false){
const isFresh = clientsCache && (Date.now() - clientsCacheLoadedAt) < CLIENT_CACHE_TTL;

if(!forceRefresh && isFresh){
return clientsCache;
}

if(!forceRefresh && clientsCachePromise){
return clientsCachePromise;
}

clientsCachePromise = db.collection("clients").get().then(snapshot=>{
clientsCache = snapshot.docs.map(doc=>({
id: doc.id,
...doc.data()
}));
clientsCacheLoadedAt = Date.now();
clientsCachePromise = null;
return clientsCache;
}).catch(error=>{
clientsCachePromise = null;
throw error;
});

return clientsCachePromise;
}

function invalidateClientsCache(){
clientsCache = null;
clientsCacheLoadedAt = 0;
clientsCachePromise = null;
}

function getLegacyClientNameParts(value){
const fullName = String(value || "").trim();
const underscoreIndex = fullName.lastIndexOf("_");
if(underscoreIndex <= 0){
return { fullName, baseName: fullName, citySuffix: "" };
}
return {
fullName,
baseName: fullName.slice(0, underscoreIndex).trim(),
citySuffix: fullName.slice(underscoreIndex + 1).trim()
};
}

async function normalizeSingleClientNames(){
if(localStorage.getItem("singleClientNamesNormalizedV1") === "done"){
return;
}

const snapshot = await db.collection("clients").get();
const clients = snapshot.docs.map(doc => ({ id:doc.id, ...doc.data() }));
const counts = new Map();

clients.forEach(client => {
const parts = getLegacyClientNameParts(client.fullName);
const key = parts.baseName.toLowerCase();
counts.set(key, (counts.get(key) || 0) + 1);
});

let batch = db.batch();
let changed = 0;
let pendingBatchWrites = 0;
const commitBatch = async () => {
if(pendingBatchWrites){
await batch.commit();
batch = db.batch();
pendingBatchWrites = 0;
}
};

for(const client of clients){
const parts = getLegacyClientNameParts(client.fullName);
if(!parts.citySuffix || !parts.baseName){
continue;
}
const key = parts.baseName.toLowerCase();
if((counts.get(key) || 0) === 1){
batch.update(db.collection("clients").doc(client.id), {
fullName: parts.baseName,
legacyFullName: parts.fullName,
nameNormalizedAt: firebase.firestore.FieldValue.serverTimestamp()
});
changed += 1;
pendingBatchWrites += 1;
if(pendingBatchWrites >= 450){
await commitBatch();
}
}
}

if(changed){
await commitBatch();
invalidateClientsCache();
}

localStorage.setItem("singleClientNamesNormalizedV1", "done");

if(typeof loadDashboard === "function"){
loadDashboard();
}
if(currentClientId && typeof loadClient === "function"){
loadClient(currentClientId);
}
}

function sanitizeAuditValue(value, depth = 0){
if(value === null || value === undefined){
return value;
}
if(value instanceof Date){
return value.toISOString();
}
if(value?.toDate){
return value.toDate().toISOString();
}
if(Array.isArray(value)){
return value.slice(0, 20).map(item => sanitizeAuditValue(item, depth + 1));
}
if(typeof value === "object"){
if(depth >= 2){
return "[object]";
}
return Object.keys(value).slice(0, 30).reduce((result, key) => {
const cleanKey = String(key).slice(0, 80);
result[cleanKey] = sanitizeAuditValue(value[key], depth + 1);
return result;
}, {});
}
if(typeof value === "string"){
return value.slice(0, 500);
}
return value;
}

async function logAuditEvent(action, details = {}){
try{
const user = auth.currentUser;
if(!user){
return;
}

await db.collection("auditLogs").add({
action: String(action || "unknown").slice(0, 120),
actorUid: user.uid,
actorEmail: user.email || "",
clientId: details.clientId || currentClientId || "",
clientName: details.clientName || currentClientName || "",
targetType: details.targetType || "",
targetPath: details.targetPath || "",
metadata: sanitizeAuditValue(details.metadata || {}),
createdAt: firebase.firestore.FieldValue.serverTimestamp()
});
}catch(error){
console.warn("Audit log failed", error);
}
}

