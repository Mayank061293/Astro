/* ================= AUTO MIGRATE ================= */

async function migratePayments(){
if(localStorage.getItem("astroPaymentsMigratedV2")==="done"){
return;
}

let clients = await getAllClientsCached();
let needsMigration = clients.some(d=> d.payment && !d.payments);

if(!needsMigration){
localStorage.setItem("astroPaymentsMigratedV2","done");
return;
}

for(let d of clients){
if(d.payment && !d.payments){
await db.collection("clients").doc(d.id).update({
payments:[{amount:d.payment,date:d.createdAt||new Date()}],
payment: firebase.firestore.FieldValue.delete()
});
}
}
localStorage.setItem("astroPaymentsMigratedV2","done");
invalidateClientsCache();
}

/* ================= DASHBOARD ================= */

let dashboardLoadPromise = null;
let dashboardLoadedAt = 0;
const DASHBOARD_CACHE_TTL = 30000;

function yieldDashboardFrame(){
return new Promise(resolve => setTimeout(resolve, 0));
}

function getDashboardClientNameParts(client){
const fullName = String(client?.fullName || "").trim();
const underscoreIndex = fullName.lastIndexOf("_");
const suffixCity = underscoreIndex > 0 ? fullName.slice(underscoreIndex + 1).trim() : "";
const baseName = underscoreIndex > 0 ? fullName.slice(0, underscoreIndex).trim() : fullName;
const city = String(client?.city || suffixCity || "").trim();
return {
baseName: baseName || fullName || "Unnamed Client",
city
};
}

function getDashboardClientDisplayName(client, duplicateNameCounts){
const parts = getDashboardClientNameParts(client);
const key = parts.baseName.toLowerCase();
if((duplicateNameCounts.get(key) || 0) > 1 && parts.city){
return `${parts.baseName}_${parts.city}`;
}
return parts.baseName;
}

async function loadDashboard(forceRefresh = false){
if(dashboardLoadPromise){
return dashboardLoadPromise;
}

if(!forceRefresh && dashboardLoadedAt && Date.now() - dashboardLoadedAt < DASHBOARD_CACHE_TTL){
return;
}

dashboardLoadPromise = loadDashboardInner()
.finally(() => {
dashboardLoadedAt = Date.now();
dashboardLoadPromise = null;
});

return dashboardLoadPromise;
}

async function loadDashboardInner(){

let todayTasks = 0;
let overdueTasks = 0;
let pendingPayments = 0;
let todayBirthdays = 0;

let today = new Date();
today.setHours(0,0,0,0);

let todayStr = today.toISOString().split("T")[0];

let now = new Date();
let monthStart = new Date(now.getFullYear(),now.getMonth(),1);
let weekAgo = new Date();
weekAgo.setDate(now.getDate()-7);

let totalClients=0,totalSales=0,monthlyClients=0,monthlySales=0;

const [clients, taskSnapshot] = await Promise.all([
getAllClientsCached(),
db.collection("tasks").get()
]);

let weekBox=document.getElementById("weekClients");
let recentClients = [];
const duplicateNameCounts = new Map();

for(let index = 0; index < clients.length; index++){
let d = clients[index];
totalClients++;
const clientNameKey = getDashboardClientNameParts(d).baseName.toLowerCase();
duplicateNameCounts.set(clientNameKey, (duplicateNameCounts.get(clientNameKey) || 0) + 1);

if(d.payments){
for(const p of d.payments){
totalSales+=Number(p.amount);

let payDate=parseAppDate(p.date);

if(payDate && payDate>=monthStart){
monthlySales+=Number(p.amount);
}
}
}

let created=parseAppDate(d.createdAt);

if(created){
if(created>=monthStart){
monthlyClients++;
}

if(created>=weekAgo){
recentClients.push({ id: d.id, fullName: d.fullName || "", city: d.city || "", created });
}
}

/* ===== BIRTHDAY COUNT ===== */

if(d.birthday){
let dob = d.birthday.toDate ? d.birthday.toDate() : new Date(d.birthday);

if(dob.getDate()===today.getDate() && dob.getMonth()===today.getMonth()){
todayBirthdays++;
}
}

if(index > 0 && index % 100 === 0){
await yieldDashboardFrame();
}
}

if(weekBox){
recentClients.sort((a,b)=> b.created - a.created);
if(recentClients.length){
weekBox.innerHTML = recentClients.slice(0, 12).map(client=>
`<div class="file-item" onclick="openClient('${client.id}')">${getDashboardClientDisplayName(client, duplicateNameCounts)}</div>`
).join("");
}else{
weekBox.innerHTML = "<div class='file-item'>No recent clients</div>";
}
}

document.getElementById("totalClients").innerText=totalClients;
document.getElementById("totalSales").innerText=totalSales;
document.getElementById("monthlyClients").innerText=monthlyClients;
document.getElementById("monthlySales").innerText=monthlySales;
document.getElementById("todayBirthdays").innerText=todayBirthdays;
let processedTasks = 0;
for(const doc of taskSnapshot.docs){

let d = doc.data();

if(d.dueDate){

let due = new Date(d.dueDate);
due.setHours(0,0,0,0);

if(due.getTime() === today.getTime()){
todayTasks++;
}

if(d.status !== "Completed" && due < today){
overdueTasks++;
}

}

if(d.paymentStatus === "Pending"){
pendingPayments += Number(d.amount || 0);
}

processedTasks++;
if(processedTasks % 100 === 0){
await yieldDashboardFrame();
}
}

document.getElementById("todayTasks").innerText = todayTasks;
document.getElementById("overdueTasks").innerText = overdueTasks;
document.getElementById("pendingPayments").innerText = pendingPayments;


}


