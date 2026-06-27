function openTaskForm(){

const popup = document.getElementById("taskPopup");

if(popup){
popup.style.display = "flex";
}

}

function closeTaskForm(){

const popup = document.getElementById("taskPopup");

if(popup){
popup.style.display = "none";
}

}

/* ================= SAVE TASK ================= */

async function saveTask(){
if(window.astroActionLocks?.["task-save"]){
return;
}
window.astroActionLocks = window.astroActionLocks || {};
window.astroActionLocks["task-save"] = true;

if(!selectedClientId){
alert("Please select client from suggestion list");
window.astroActionLocks["task-save"] = false;
return;
}

const clientName = document.getElementById("taskClient").value;
const taskType = document.getElementById("taskType").value;
const personName = document.getElementById("taskPerson").value;
const priority = document.getElementById("taskPriority").value;
const dueDate = document.getElementById("taskDueDate").value;
const amount = document.getElementById("taskAmount").value;
const paymentStatus = document.getElementById("taskPayment").value;
const status = document.getElementById("taskStatus").value;

const dob = document.getElementById("taskDOB").value;
const birthTime = document.getElementById("taskBirthTime").value;
const birthCity = document.getElementById("taskBirthCity").value;
const birthState = document.getElementById("taskBirthState").value;
const birthCountry = document.getElementById("taskBirthCountry").value;

if(!clientName || !taskType){
alert("Please fill required fields");
window.astroActionLocks["task-save"] = false;
return;
}

try{
await db.collection("tasks").add({

clientId: selectedClientId,
clientName: clientName,
taskType: taskType,
personName: personName,
priority: priority,
dueDate: dueDate,
amount: Number(amount || 0),
paymentStatus: paymentStatus,
status: status,
dob: dob,
birthTime: birthTime,
birthCity: birthCity,
birthState: birthState,
birthCountry: birthCountry,
createdAt: new Date()
});

alert("Task saved successfully");

closeTaskForm();

/* reset form */

document.getElementById("taskClient").value="";
document.getElementById("taskPerson").value="";
document.getElementById("taskAmount").value="";
document.getElementById("taskDueDate").value="";
selectedClientId = null;

loadTasks();
}catch(error){
console.error("Unable to save task", error);
alert("Task save nahi ho pa raha.");
}finally{
window.astroActionLocks["task-save"] = false;
}

}

/* ================= LOAD TASKS ================= */

function loadTasks(){

const body = document.getElementById("tasksBody");

if(!body) return;

body.innerHTML = "Loading...";

db.collection("tasks")
.orderBy("createdAt","desc")
.get()
.then(snapshot=>{

body.innerHTML = "";

snapshot.forEach(doc=>{

const d = doc.data();

body.innerHTML += `
<tr>

<td>${d.taskType || ""}</td>

<td style="cursor:pointer;color:#38bdf8;"
onclick="openClient('${d.clientId}')">

${(d.clientName || "").replaceAll("_"," ")}

</td>

<td onclick="openTaskDetails('${doc.id}')" 
style="cursor:pointer;color:#38bdf8">

${d.personName || ""}

</td>

<td>

<select onchange="updatePriority('${doc.id}',this.value)">
<option ${d.priority==="Low"?"selected":""}>Low</option>
<option ${d.priority==="Normal"?"selected":""}>Normal</option>
<option ${d.priority==="High"?"selected":""}>High</option>
<option ${d.priority==="Urgent"?"selected":""}>Urgent</option>
</select>

</td>

<td>${d.dueDate || ""}</td>

<td>₹${d.amount || 0}</td>

<td>

<select onchange="updatePayment('${doc.id}',this.value)">
<option ${d.paymentStatus==="Pending"?"selected":""}>Pending</option>
<option ${d.paymentStatus==="Received"?"selected":""}>Received</option>
</select>

</td>

<td>

<select onchange="updateStatus('${doc.id}',this.value)">
<option ${d.status==="Pending"?"selected":""}>Pending</option>
<option ${d.status==="In Progress"?"selected":""}>In Progress</option>
<option ${d.status==="Completed"?"selected":""}>Completed</option>
</select>

</td>

<td>
<b>DOB:</b> ${d.dob || "-"} <br>

<b>Time:</b> ${d.birthTime || "-"} <br>

<b>City:</b> ${d.birthCity || "-"} <br>

<b>State:</b> ${d.birthState || "-"}

</td>

<td>

<button onclick="deleteTask('${doc.id}')">Delete</button>

</td>

</tr>
`;

});

if(snapshot.empty){
body.innerHTML = "<tr><td colspan='9'>No tasks found</td></tr>";
}

});

}

function updatePriority(taskId, value){

db.collection("tasks").doc(taskId).update({
priority: value
}).then(()=>{
loadTasks();
loadDashboard(true);
});

}

function updatePayment(taskId, value){

db.collection("tasks").doc(taskId).update({
paymentStatus: value
}).then(()=>{
loadTasks();
loadDashboard(true);
});

}

function updateStatus(taskId, value){

db.collection("tasks").doc(taskId).update({
status: value
}).then(()=>{
loadTasks();
loadDashboard(true);
});

}

/* ================= PAYMENT ================= */

function markPayment(taskId){

db.collection("tasks").doc(taskId).update({

paymentStatus:"Received"

}).then(()=>{

loadTasks();

});

}

/* ================= COMPLETE TASK ================= */

function completeTask(taskId){

db.collection("tasks").doc(taskId).update({

status:"Completed"

}).then(()=>{

loadTasks();

});

}

/* ================= DELETE TASK ================= */

function deleteTask(taskId){

if(!confirm("Delete this task?")) return;

db.collection("tasks").doc(taskId).delete().then(()=>{

loadTasks();

});

}

/* ================= CLIENT TASKS ================= */

function loadClientTasks(clientId){

const box = document.getElementById("clientTasks");

if(!box) return;

box.innerHTML = "Loading...";

db.collection("tasks")
.where("clientId","==",clientId)
.get()
.then(snapshot=>{

if(snapshot.empty){
box.innerHTML = "No tasks found";
return;
}

let html = "<ul>";

snapshot.forEach(doc=>{

const d = doc.data();

html += `
<li>

${d.taskType || ""} - ${d.personName || ""}

<br>
Due: ${d.dueDate || ""}

<br>
Status: ${d.status || ""}

</li>
<hr>
`;

});

html += "</ul>";

box.innerHTML = html;

});

}

/* ================= CLIENT AUTOCOMPLETE ================= */

function searchClients(text){

const box = document.getElementById("clientSuggestions");

if(!box) return;

if(!text){
box.innerHTML="";
return;
}

getAllClientsCached().then(clients=>{

box.innerHTML="";

clients
.filter(d=> d.fullName && d.fullName.toLowerCase().includes(text.toLowerCase()))
.sort((a,b)=> a.fullName.localeCompare(b.fullName))
.slice(0, 15)
.forEach(d=>{

box.innerHTML += `
<div class="suggest-item"
onclick="selectClient('${d.id}','${d.fullName}')">

${d.fullName.replaceAll("_"," ")}

</div>
`;

});

});

}

/* ================= SELECT CLIENT ================= */

function selectClient(id,name){

selectedClientId = id;

document.getElementById("taskClient").value =
name.replaceAll("_"," ");

document.getElementById("clientSuggestions").innerHTML="";

}

function getPriorityBadge(priority){

if(priority==="Urgent"){
return `<span class="badge urgent">Urgent</span>`;
}

if(priority==="High"){
return `<span class="badge high">High</span>`;
}

if(priority==="Normal"){
return `<span class="badge normal">Normal</span>`;
}

if(priority==="Low"){
return `<span class="badge low">Low</span>`;
}

return priority;

}

function getStatusBadge(status){

if(status==="Pending"){
return `<span class="status pending">Pending</span>`;
}

if(status==="In Progress"){
return `<span class="status progress">In Progress</span>`;
}

if(status==="Completed"){
return `<span class="status done">Completed</span>`;
}

return status;

}

/* ================= LATEST TASK ================= */

db.collection("tasks")
.orderBy("createdAt","desc")
.limit(5)
.get()
.then(snapshot=>{

let body=document.getElementById("latestTasksBody");

if(!body) return;

body.innerHTML="";

if(snapshot.empty){

body.innerHTML=`<tr><td colspan="6">No tasks found</td></tr>`;
return;

}

snapshot.forEach(doc=>{

let d=doc.data();

body.innerHTML+=`

<tr>

<td style="cursor:pointer;color:#38bdf8;"
onclick="openClient('${d.clientId}')">

${(d.clientName || "").replaceAll("_"," ")}

</td>

<td style="cursor:pointer;color:#38bdf8"
onclick="openTaskDetails('${doc.id}')">

${d.personName || "-"}

</td>

<td>₹${d.amount || 0}</td>

<td class="payment-${(d.paymentStatus || "").toLowerCase()}">
${d.paymentStatus || "-"}
</td>

<td class="status-${(d.status || "").toLowerCase().replace(" ","-")}">
${d.status || "-"}
</td>

<td class="priority-${(d.priority || "").toLowerCase()}">
${d.priority || "-"}
</td>

</tr>

`;

});

});


/* ================= TASK DETAILS POPUP ================= */

function openTaskDetails(taskId){

db.collection("tasks").doc(taskId).get().then(doc=>{

if(!doc.exists) return;

let d = doc.data();

let html = `

<p><b>Task:</b> ${d.taskType || "-"}</p>

<p><b>Client:</b> ${(d.clientName || "").replaceAll("_"," ")}</p>

<p><b>Person:</b> ${d.personName || "-"}</p>

<hr>

<p><b>DOB:</b> ${d.dob || "-"}</p>

<p><b>Birth Time:</b> ${d.birthTime || "-"}</p>

<p><b>City:</b> ${d.birthCity || "-"}</p>

<p><b>State:</b> ${d.birthState || "-"}</p>

<p><b>Country:</b> ${d.birthCountry || "-"}</p>

<hr>

<p><b>Payment:</b> ${d.paymentStatus || "-"}</p>

<p><b>Status:</b> ${d.status || "-"}</p>

<p><b>Priority:</b> ${d.priority || "-"}</p>

`;

document.getElementById("taskDetailsContent").innerHTML = html;

document.getElementById("taskDetailsPopup").classList.remove("hidden");

});

}

function closeTaskDetails(){

document.getElementById("taskDetailsPopup").classList.add("hidden");

}

function filterTasks(columnIndex){

let table = document.getElementById("tasksTable");
let rows = table.getElementsByTagName("tr");

let input = event.target.value.toLowerCase();

for(let i=1;i<rows.length;i++){

let cells = rows[i].getElementsByTagName("td");

if(!cells[columnIndex]) continue;

let cell = cells[columnIndex];

let text = "";

/* check dropdown */
let select = cell.querySelector("select");

if(select){
text = select.options[select.selectedIndex].text.toLowerCase();
}else{
text = cell.innerText.toLowerCase();
}

if(text.includes(input)){
rows[i].style.display="";
}else{
rows[i].style.display="none";
}

}

}

