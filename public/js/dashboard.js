firebase.initializeApp({
apiKey:"AIzaSyD106wvdrJI0PKO93UOWCLRg94pck9O7EU",
authDomain:"astrology-automation.firebaseapp.com",
projectId:"astrology-automation",
storageBucket:"astrology-automation.firebasestorage.app",
messagingSenderId:"121376511405",
appId:"1:121376511405:web:f78dbff52d26b22640fd24"
});

const db=firebase.firestore();
const storage=firebase.storage();

let currentClientId=null;
let currentSubFolder = null;
let editMode=false;
let selectedClientId = null;

let bulkClients = [];

/* ================= THEME ================= */

const toggle = document.getElementById("themeToggle");

/* Default Dark Mode */
document.body.classList.add("dark-mode");

toggle.addEventListener("change", function(){

if(this.checked){
document.body.classList.remove("dark-mode");
document.body.classList.add("light-mode");
}else{
document.body.classList.remove("light-mode");
document.body.classList.add("dark-mode");
}

});

/* ================= NAV ================= */

function showSection(id){

  document.querySelectorAll(".section")
    .forEach(s => s.classList.remove("active"));

  const section = document.getElementById(id);

  if(section){
    section.classList.add("active");
  }

  if(id === "birthday"){
    setTimeout(()=>{
      loadTodayBirthdays();
    },100);
  }

  if(id === "bulk"){
    setTimeout(()=>{
      loadBulkClients();
    },100);
  }

  if(id === "tasks"){
    setTimeout(()=>{
    loadTasks();
    },100);
  }

  if(id === "calendar"){
    setTimeout(()=>{
    loadCalendar();
    },100);
  }
}

function logout(){
window.location.href="index.html";
}

/* ================= AUTO MIGRATE ================= */

async function migratePayments(){
let snapshot=await db.collection("clients").get();
for(let doc of snapshot.docs){
let d=doc.data();
if(d.payment && !d.payments){
await db.collection("clients").doc(doc.id).update({
payments:[{amount:d.payment,date:d.createdAt||new Date()}],
payment: firebase.firestore.FieldValue.delete()
});
}
}
}
migratePayments();

/* ================= DASHBOARD ================= */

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

function loadDashboard(){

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


/* ================= CLIENT DASHBOARD ================= */

db.collection("clients").get().then(snapshot=>{

let weekBox=document.getElementById("weekClients");
weekBox.innerHTML="";
let recentClients = [];
const duplicateNameCounts = new Map();

snapshot.forEach(doc=>{

let d=doc.data();
totalClients++;
const clientNameKey = getDashboardClientNameParts(d).baseName.toLowerCase();
duplicateNameCounts.set(clientNameKey, (duplicateNameCounts.get(clientNameKey) || 0) + 1);

if(d.payments){
d.payments.forEach(p=>{

totalSales+=Number(p.amount);

let payDate=p.date?.toDate ? p.date.toDate() : new Date(p.date);

if(payDate>=monthStart){
monthlySales+=Number(p.amount);
}

});
}

let created=d.createdAt?.toDate();

if(created){

if(created>=monthStart){
monthlyClients++;
}

if(created>=weekAgo){
recentClients.push({ id: doc.id, fullName: d.fullName || "", city: d.city || "", created });
}

}


/* ===== BIRTHDAY COUNT ===== */

if(d.birthday){

let dob = d.birthday.toDate ? d.birthday.toDate() : new Date(d.birthday);

if(dob.getDate()===today.getDate() && dob.getMonth()===today.getMonth()){
todayBirthdays++;
}

}

});

if(recentClients.length){
recentClients.sort((a,b)=> b.created - a.created);
weekBox.innerHTML = recentClients.slice(0, 12).map(client=>
`<div class="file-item" onclick="openClient('${client.id}')">${getDashboardClientDisplayName(client, duplicateNameCounts)}</div>`
).join("");
}else{
weekBox.innerHTML = "<div class='file-item'>No recent clients</div>";
}

document.getElementById("totalClients").innerText=totalClients;
document.getElementById("totalSales").innerText=totalSales;
document.getElementById("monthlyClients").innerText=monthlyClients;
document.getElementById("monthlySales").innerText=monthlySales;
document.getElementById("todayBirthdays").innerText=todayBirthdays;

});


/* ================= TASK DASHBOARD ================= */

db.collection("tasks").get().then(snapshot=>{

snapshot.forEach(doc=>{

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

});

document.getElementById("todayTasks").innerText = todayTasks;
document.getElementById("overdueTasks").innerText = overdueTasks;
document.getElementById("pendingPayments").innerText = pendingPayments;

});


}

loadDashboard();

function openClient(id){
currentClientId = id;
showSection("client");
loadClient(id);

document.getElementById("folderSection").classList.remove("hidden");
}

/* ================= CLIENT SEARCH ================= */

function searchClient(){
let text=document.getElementById("searchClient").value.toLowerCase();
let results=document.getElementById("searchResults");
results.innerHTML="";

if(!text) return;

db.collection("clients").get().then(snapshot=>{
snapshot.forEach(doc=>{
let d=doc.data();
if(d.fullName && d.fullName.toLowerCase().includes(text)){
results.innerHTML+=
`<div class="file-item" onclick="openClient('${doc.id}')">${d.fullName}</div>`;
}
});
});
}

function resetClient(){
document.getElementById("searchClient").value="";
document.getElementById("searchResults").innerHTML="";
document.getElementById("clientDetails").innerHTML="";
}

function loadClient(id){

  currentClientId = id;  

  db.collection("clients").doc(id).get().then(doc=>{
    if(!doc.exists) return;

    let d = doc.data();

    let totalPay = 0;
    if(d.payments){
      d.payments.forEach(p=> totalPay += Number(p.amount));
    }

let html = `
<div class="card client-view">

<div class="client-header">
<h2>${d.fullName}</h2>

${d.photoURL ? `
<div style="margin-top:10px;margin-bottom:10px;">
<img src="${d.photoURL}" 
style="width:120px;height:120px;border-radius:8px;object-fit:cover;">
</div>
` : ""}

<div>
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

<div style="margin-bottom:15px;">
<input type="file" id="photoUpload" accept="image/*">

<button onclick="updatePhoto('${id}')">
Update Photo
</button>

<button onclick="deletePhoto('${id}')" 
style="background:#ef4444;color:white;margin-left:5px;">
Delete Photo
</button>
</div>


<div class="client-details">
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
${d.birthCity ? `<p><b>Birth City:</b> ${d.birthCity}</p>` : ""}
${d.birthState ? `<p><b>Birth State:</b> ${d.birthState}</p>` : ""}
${d.birthCountry ? `<p><b>Birth Country:</b> ${d.birthCountry}</p>` : ""}

${d.timeOfBirth ? `<p><b>Time of Birth:</b> ${d.timeOfBirth}</p>` : ""}

${d.service ? `<p><b>Service:</b> ${d.service}</p>` : ""}
${d.category ? `<p><b>Category:</b> ${d.category}</p>` : ""}

${d.relativeName ? `<p><b>Relative Name:</b> ${d.relativeName}</p>` : ""}
${d.relation ? `<p><b>Relation:</b> ${d.relation}</p>` : ""}
${d.relativePhone ? `<p><b>Relative Phone:</b> ${d.relativePhone}</p>` : ""}

<p><b>Total Payment:</b> ₹${totalPay}</p>

<p><b>Number of Readings:</b> ${d.readings || 0}</p>

<div style="margin-top:10px;">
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

<div class="payment-section">
<h3>Add Payment</h3>
<input type="number" id="newPaymentAmount" placeholder="Enter Amount">
<select id="paymentMode">
<option value="UPI">UPI</option>
<option value="Cash">Cash</option>
<option value="Bank Transfer">Bank Transfer</option>
<option value="Card">Card</option>
<option value="Other">Other</option>
</select>
<button onclick="addPayment('${id}')">Add Payment</button>
</div>

</div>
`;

document.getElementById("clientDetails").innerHTML = html;

loadClientTasks(id);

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
<label>Birth City</label>
<input id="editBirthCity" value="${d.birthCity||""}">
</div>

<div class="form-group">
<label>Birth State</label>
<input id="editBirthState" value="${d.birthState||""}">
</div>

<div class="form-group">
<label>Birth Country</label>
<input id="editBirthCountry" value="${d.birthCountry||""}">
</div>

<div class="form-group">
<label>Time of Birth</label>
<input id="editTimeOfBirth" value="${d.timeOfBirth||""}">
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
<button onclick="saveEdit('${id}')">Save</button>
<button onclick="loadClient('${id}')">Cancel</button>

</div>
`;

});
}

function saveEdit(id){

let dobInput = document.getElementById("editBirthday").value;
let parts = dobInput.split("-");
let isoDate = new Date(parts[2], parts[1]-1, parts[0]);

db.collection("clients").doc(id).update({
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
birthday: isoDate,
notes: document.getElementById("editNotes").value,
birthCity: document.getElementById("editBirthCity").value,
birthState: document.getElementById("editBirthState").value,
birthCountry: document.getElementById("editBirthCountry").value,
timeOfBirth: document.getElementById("editTimeOfBirth").value,
service: document.getElementById("editService").value,
category: document.getElementById("editCategory").value,
relativeName: document.getElementById("editRelativeName").value,
relation: document.getElementById("editRelation").value,
relativePhone: document.getElementById("editRelativePhone").value
}).then(()=>{
loadClient(id);
});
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

document.getElementById("newPaymentAmount").value="";

loadClient(id);
loadDashboard();

});

}

/* ================= CLIENT FOLDER SYSTEM CLEAN ================= */

function loadFolder(folderName){

toggleMatchMakingUI(folderName);

if(!currentClientId) return;

let list=document.getElementById("filesList");
list.innerHTML="Loading...";

db.collection("clients").doc(currentClientId).get().then(doc=>{

let clientName = doc.data().fullName;

let path = "clients/" + clientName + "/" + folderName;

storage.ref(path).listAll().then(result=>{

list.innerHTML="";

if(result.items.length===0){
list.innerHTML="<p>No files found</p>";
}

result.prefixes.forEach(folder=>{

let folderName = folder.name;

list.innerHTML += `
<div class="file-item" style="font-weight:bold;color:#38bdf8;cursor:pointer;"
onclick="loadSubFolder('${folder.fullPath}')">

📁 ${folderName}
</div>
`;

});

result.items.forEach(file=>{
file.getDownloadURL().then(url=>{
list.innerHTML+=`
<div class="file-item">

<a href="${url}" target="_blank">${file.name}</a>

<button onclick="deleteFile('${file.fullPath}')"
style="margin-left:10px;background:#ef4444;color:white;">
Delete
</button>

</div>
`;
});
});

}).catch(err=>{
list.innerHTML="Folder empty or not found";
console.error(err);
});

});
}

function uploadFile(){

if(!currentClientId) return alert("Select Client First");

let file=document.getElementById("fileUpload").files[0];
let folder=document.getElementById("folderSelect").value;

if(!file) return alert("Select file first");

db.collection("clients").doc(currentClientId).get().then(doc=>{

let clientName = doc.data().fullName;

let path;

if(currentSubFolder){
path = currentSubFolder + "/" + file.name;
}else{
path = "clients/" + clientName + "/" + folder + "/" + file.name;
}

storage.ref(path).put(file).then(()=>{
alert("Uploaded Successfully");
loadFolder(folder);
});

});
}

/* ================= SHARE PORTAL ================= */

function shareWhatsApp(){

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

      const message =
        "Hello " + data.fullName + ",\n\n" +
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


function shareEmail(){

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


/* ================= TOKEN GENERATOR ================= */

function generateToken(length = 40) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let token = "";
  for (let i = 0; i < length; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

/* ================= ULTRA STABLE AUDIO SYSTEM ================= */

let mediaRecorder = null;
let audioChunks = [];
let timerInterval = null;
let seconds = 0;
let currentStream = null;

let audioContext = null;
let analyser = null;
let source = null;
let dataArray = null;
let animationId = null;

let recordingState = "idle"; // idle | recording | paused

/* ================= START ================= */

async function startRecording(){

  if(!currentClientId){
    alert("Select client first");
    return;
  }

  if(recordingState === "recording") return;

  try {

    currentStream = await navigator.mediaDevices.getUserMedia({ audio: true });

    mediaRecorder = new MediaRecorder(currentStream);
    audioChunks = [];
    seconds = 0;

    mediaRecorder.ondataavailable = e => {
      if(e.data.size > 0){
        audioChunks.push(e.data);
      }
    };

    mediaRecorder.onstop = handleRecordingStop;

    mediaRecorder.start();

    recordingState = "recording";

    startTimer();
    setupWaveform(currentStream);

  } catch(err){
    alert("Microphone permission denied");
  }
}

/* ================= PAUSE ================= */

function pauseRecording(){

  if(mediaRecorder && recordingState === "recording"){

    mediaRecorder.pause();
    recordingState = "paused";

    stopTimer();
    stopWave();

  }

}

/* ================= RESUME ================= */

function resumeRecording(){

  if(mediaRecorder && recordingState === "paused"){

    mediaRecorder.resume();
    recordingState = "recording";

    startTimer();
    drawWave();

  }

}

/* ================= STOP ================= */

function stopRecording(){

  if(!mediaRecorder || recordingState === "idle") return;

  mediaRecorder.stop();
  recordingState = "idle";

  stopTimer();
  stopWave();

  if(currentStream){
    currentStream.getTracks().forEach(track => track.stop());
  }

}

/* ================= HANDLE STOP ================= */

function handleRecordingStop(){

  if(audioChunks.length === 0) return;

  let blob = new Blob(audioChunks, { type: "audio/webm" });
  let fileName = "audio_" + Date.now() + ".webm";

  db.collection("clients").doc(currentClientId).get().then(doc=>{

    let clientName = doc.data().fullName;
    let path = "clients/" + clientName + "/Audio/" + fileName;

    storage.ref(path).put(blob,{
      contentType:"audio/webm"
    }).then(()=>{
      loadAudioList();
    });

  });

}

/* ================= TIMER ================= */

function startTimer(){

  if(timerInterval) return;

  timerInterval = setInterval(()=>{
    seconds++;

    let m = Math.floor(seconds/60);
    let s = seconds%60;

    document.getElementById("timer").innerText =
      ("0"+m).slice(-2) + ":" + ("0"+s).slice(-2);

  },1000);

}

function stopTimer(){

  if(timerInterval){
    clearInterval(timerInterval);
    timerInterval = null;
  }

}

/* ================= WAVEFORM ================= */

function setupWaveform(stream){

  audioContext = new (window.AudioContext || window.webkitAudioContext)();
  analyser = audioContext.createAnalyser();
  source = audioContext.createMediaStreamSource(stream);

  source.connect(analyser);
  analyser.fftSize = 2048;

  dataArray = new Uint8Array(analyser.frequencyBinCount);

  drawWave();

}

function drawWave(){

  if(!analyser || recordingState !== "recording") return;

  const canvas = document.getElementById("waveCanvas");
  const ctx = canvas.getContext("2d");

  analyser.getByteTimeDomainData(dataArray);

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0,0,canvas.width,canvas.height);

  ctx.lineWidth = 2;
  ctx.strokeStyle = "#38bdf8";

  ctx.beginPath();

  let sliceWidth = canvas.width / dataArray.length;
  let x = 0;

  for(let i=0;i<dataArray.length;i++){
    let v = dataArray[i]/128.0;
    let y = v * canvas.height/2;

    if(i===0){
      ctx.moveTo(x,y);
    } else {
      ctx.lineTo(x,y);
    }

    x += sliceWidth;
  }

  ctx.lineTo(canvas.width, canvas.height/2);
  ctx.stroke();

  animationId = requestAnimationFrame(drawWave);

}

function stopWave(){
  if(animationId){
    cancelAnimationFrame(animationId);
    animationId = null;
  }
}

/* ================= LOAD AUDIO ================= */

function loadAudioList(){

  if(!currentClientId) return;

  db.collection("clients").doc(currentClientId).get().then(doc=>{

    let clientName = doc.data().fullName;
    let path = "clients/" + clientName + "/Audio";

    let list = document.getElementById("audioList");
    list.innerHTML = "Loading...";

    storage.ref(path).listAll().then(res=>{

      list.innerHTML = "";

      if(res.items.length === 0){
        list.innerHTML = "No audio files";
        return;
      }

      res.items.forEach(file=>{

        file.getDownloadURL().then(url=>{

          list.innerHTML += `
            <div class="file-item">
              <audio controls src="${url}"></audio>
              <br>
              <a href="${url}" download>Download</a>
              <button onclick="deleteAudio('${file.fullPath}')">Delete</button>
            </div>
          `;

        });

      });

    });

  });

}

function deleteAudio(path){
  if(!confirm("Delete this audio?")) return;
  storage.ref(path).delete().then(()=>{
    loadAudioList();
  });
}



function generateReport(){

  const period = document.getElementById("reportPeriod").value;
  let startDate = new Date();
  let endDate = new Date();

  if(period === "custom"){
    const from = document.getElementById("reportFrom").value;
    const to = document.getElementById("reportTo").value;

    if(!from || !to){
      alert("Please select both dates");
      return;
    }

    startDate = new Date(from);
    endDate = new Date(to);

  } else {
    startDate.setDate(startDate.getDate() - Number(period));
  }

  let totalClients = 0;
  let totalRevenue = 0;
  let totalPayments = 0;

  let cityCount = {};
  let clientRevenue = {};
  let monthlyRevenue = {};

  db.collection("clients").get().then(snapshot=>{

    snapshot.forEach(doc=>{

      let d = doc.data();
      let hasPaymentInRange = false;

      if(d.payments){
        d.payments.forEach(p=>{

          let payDate = p.date?.toDate ? p.date.toDate() : new Date(p.date);

          /* -------- PERIOD FILTER -------- */

          if(payDate >= startDate && payDate <= endDate){

            totalRevenue += p.amount;
            totalPayments++;
            hasPaymentInRange = true;

            if(!clientRevenue[d.fullName]){
              clientRevenue[d.fullName] = 0;
            }
            clientRevenue[d.fullName] += p.amount;
          }

          /* -------- MONTHLY TREND (ALL TIME) -------- */

          let monthKey =
            payDate.getFullYear() + "-" +
            ("0" + (payDate.getMonth()+1)).slice(-2);

          if(!monthlyRevenue[monthKey]){
            monthlyRevenue[monthKey] = 0;
          }

          monthlyRevenue[monthKey] += p.amount;

        });
      }

      if(hasPaymentInRange){
        totalClients++;

        if(d.city){
          cityCount[d.city] = (cityCount[d.city] || 0) + 1;
        }
      }

    });

    let avgPayment = totalPayments
      ? (totalRevenue / totalPayments).toFixed(2)
      : 0;

    let topClient = "-";
    let topAmount = 0;

    if(Object.keys(clientRevenue).length > 0){
      topClient = Object.keys(clientRevenue).reduce((a,b)=>
        clientRevenue[a] > clientRevenue[b] ? a : b
      );
      topAmount = clientRevenue[topClient];
    }

    /* -------- LOCATION TABLE -------- */

    let locationTable = `
      <table border="1" cellpadding="8"
        style="width:100%; border-collapse:collapse; margin-top:10px;">
        <tr>
          <th>City</th>
          <th>Total Clients</th>
        </tr>
    `;

    Object.keys(cityCount).forEach(city=>{
      locationTable += `
        <tr>
          <td>${city}</td>
          <td>${cityCount[city]}</td>
        </tr>
      `;
    });

    locationTable += "</table>";

    document.getElementById("reportResult").innerHTML = `
      <div class="card">
        <h3>Summary</h3>
        <p><b>Total Clients:</b> ${totalClients}</p>
        <p><b>Total Revenue:</b> ₹${totalRevenue}</p>
        <p><b>Total Payments:</b> ${totalPayments}</p>
        <p><b>Average Payment:</b> ₹${avgPayment}</p>
      </div>

      <div class="card">
        <h3>Top Client</h3>
        <p><b>${topClient}</b></p>
        <p>₹${topAmount}</p>
      </div>

      <div class="card">
        <h3>Location Breakdown</h3>
        ${locationTable}
      </div>
    `;

    /* ===== SAFE CHART DESTROY ===== */

    if(window.revenueChartInstance){
      window.revenueChartInstance.destroy();
    }
    if(window.locationChartInstance){
      window.locationChartInstance.destroy();
    }
    if(window.trendChartInstance){
      window.trendChartInstance.destroy();
    }

    /* -------- REVENUE BAR -------- */

    const revenueCanvas = document.getElementById("revenueChart");

    if(revenueCanvas && Object.keys(clientRevenue).length > 0){

      window.revenueChartInstance = new Chart(
        revenueCanvas.getContext("2d"),
        {
          type: "bar",
          data: {
            labels: Object.keys(clientRevenue),
            datasets: [{
              label: "Revenue by Client",
              data: Object.values(clientRevenue),
              backgroundColor: "#38bdf8"
            }]
          },
          options: { responsive: true }
        }
      );
    }

    /* -------- LOCATION PIE -------- */

    const locationCanvas = document.getElementById("locationChart");

    if(locationCanvas && Object.keys(cityCount).length > 0){

      window.locationChartInstance = new Chart(
        locationCanvas.getContext("2d"),
        {
          type: "pie",
          data: {
            labels: Object.keys(cityCount),
            datasets: [{
              data: Object.values(cityCount),
              backgroundColor: [
                "#f87171","#60a5fa",
                "#34d399","#fbbf24","#a78bfa"
              ]
            }]
          },
          options: { responsive: true }
        }
      );
    }

    /* -------- MONTHLY TREND LINE -------- */

    const trendCanvas = document.getElementById("trendChart");

    if(trendCanvas && Object.keys(monthlyRevenue).length > 0){

      window.trendChartInstance = new Chart(
        trendCanvas.getContext("2d"),
        {
          type: "line",
          data: {
            labels: Object.keys(monthlyRevenue),
            datasets: [{
              label: "Monthly Revenue",
              data: Object.values(monthlyRevenue),
              borderColor: "#34d399",
              backgroundColor: "rgba(52,211,153,0.2)",
              tension: 0.4,
              fill: true
            }]
          },
          options: { responsive: true }
        }
      );
    }

  });

}

function downloadMonthlyReport(){

  const period = document.getElementById("reportPeriod").value;
  let startDate = new Date();
  let endDate = new Date();

  /* -------- SAME FILTER LOGIC AS generateReport -------- */

  if(period === "custom"){
    const from = document.getElementById("reportFrom").value;
    const to = document.getElementById("reportTo").value;

    if(!from || !to){
      alert("Please select both dates");
      return;
    }

    startDate = new Date(from);
    endDate = new Date(to);

  } else {
    startDate.setDate(startDate.getDate() - Number(period));
  }

  let csvData = [];
  csvData.push([
    "Client Name",
    "Amount",
    "Payment Date",
    "City",
    "State",
    "Country"
  ]);

  db.collection("clients").get().then(snapshot=>{

    snapshot.forEach(doc=>{

      let d = doc.data();

      if(d.payments){

        d.payments.forEach(p=>{

          let payDate = p.date?.toDate
            ? p.date.toDate()
            : new Date(p.date);

          if(payDate >= startDate && payDate <= endDate){

            csvData.push([
              d.fullName || "-",
              p.amount || 0,
              payDate.toLocaleDateString(),
              d.city || "-",
              d.state || "-",
              d.country || "-"
            ]);

          }

        });

      }

    });

    if(csvData.length === 1){
      alert("No payments found for selected period.");
      return;
    }

    /* -------- CSV CREATE -------- */

    let csvContent =
      "data:text/csv;charset=utf-8," +
      csvData.map(row => row.join(",")).join("\n");

    let encodedUri = encodeURI(csvContent);

    let link = document.createElement("a");
    link.setAttribute("href", encodedUri);

    link.setAttribute(
      "download",
      "payment_report_" + new Date().toISOString().split("T")[0] + ".csv"
    );

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

  });

}

function toggleCustomDate(){
  const value = document.getElementById("reportPeriod").value;
  const box = document.getElementById("customDateBox");

  if(value === "custom"){
    box.style.display = "block";
  } else {
    box.style.display = "none";
  }
}

/*----------------Birthday------------*/

function loadTodayBirthdays(){

  const today = new Date();
  const todayDay = today.getDate();
  const todayMonth = today.getMonth() + 1;

  const listBox = document.getElementById("todayBirthdayList");

    if(!listBox){
        console.log("Birthday container not found");
        return;
    }

    listBox.innerHTML = "Loading...";
  db.collection("clients").get().then(snapshot=>{

    let found = false;
    listBox.innerHTML = "";

    snapshot.forEach(doc=>{

      const d = doc.data();

      if(!d.birthday) return;

      const dob = new Date(d.birthday);

      const day = dob.getDate();
      const month = dob.getMonth() + 1;

      if(day === todayDay && month === todayMonth){

        found = true;

        listBox.innerHTML += `
          <div class="card" style="margin-top:10px;">
            <h4>${d.fullName}</h4>
            <p>${d.city || ""}</p>
            <button onclick="sendBirthdayWhatsApp('${doc.id}')">
              🎉 WhatsApp Wish
            </button>
            <button onclick="sendBirthdayEmail('${doc.id}')">
              📧 Email Wish
            </button>
          </div>
        `;

      }

    });

    if(!found){
      listBox.innerHTML = "No birthdays today 🎈";
    }

  });

}

function sendBirthdayWhatsApp(clientId){

  db.collection("clients").doc(clientId).get().then(doc=>{

    const d = doc.data();
    const phone = d.phones?.[0];

    if(!phone){
      alert("Phone not found");
      return;
    }

    const message =
      "Dear " + d.fullName + ",\n\n" +
      "🎂 Wishing you a very Happy Birthday!\n\n" +
      "May this year bring you success, happiness and positivity.\n\n" +
      "Regards,\nBharat Patni Astrology 🔮";

    window.open(
      "https://wa.me/" + phone +
      "?text=" + encodeURIComponent(message),
      "_blank"
    );

  });

}


function sendBirthdayEmail(clientId){

  db.collection("clients").doc(clientId).get().then(doc=>{

    const d = doc.data();
    const email = d.email;

    if(!email){
      alert("Email not found");
      return;
    }

    const subject = "Happy Birthday 🎂";
    const body =
      "Dear " + d.fullName + ",\n\n" +
      "Wishing you a very Happy Birthday!\n\n" +
      "May this year bring prosperity and peace.\n\n" +
      "Regards,\nBharat Patni Astrology";

    window.location.href =
      "mailto:" + email +
      "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(body);

  });

}

/* ================= BULK SYSTEM ================= */

function loadBulkClients(){

  const listBox = document.getElementById("bulkClientList");

  if(!listBox){
    console.log("Bulk container not found");
    return;
  }

  const filter = document.getElementById("bulkFilter")?.value || "all";
  const value = document.getElementById("bulkFilterValue")?.value
                  .trim()
                  .toLowerCase() || "";

  bulkClients = [];
  listBox.innerHTML = "Loading...";

  db.collection("clients").get().then(snapshot=>{

    listBox.innerHTML = "";

    snapshot.forEach(doc=>{

      const d = doc.data();
      let match = false;

      if(filter === "all"){
        match = true;
      }

      else if(filter === "city" && d.city?.toLowerCase().includes(value)){
        match = true;
      }

      else if(filter === "state" && d.state?.toLowerCase().includes(value)){
        match = true;
      }

      else if(filter === "country" && d.country?.toLowerCase().includes(value)){
        match = true;
      }

      if(match){

        bulkClients.push({
          id: doc.id,
          ...d
        });

        listBox.innerHTML += `
          <div style="margin-bottom:5px;">
            <input type="checkbox"
                   class="bulkCheckbox"
                   value="${doc.id}"
                   onchange="updateBulkCount()">

            ${d.fullName} (${d.city || ""})
          </div>
        `;
      }

    });

    updateBulkCount();

  });

}

function updateBulkCount(){

  const checkboxes = document.querySelectorAll(".bulkCheckbox:checked");

  document.getElementById("bulkCount").innerText = checkboxes.length;

}

function sendBulkWhatsApp(){

  const message = document.getElementById("bulkMessage").value;

  if(!message){
    alert("Please write a message");
    return;
  }

  const selected = document.querySelectorAll(".bulkCheckbox:checked");

  if(selected.length === 0){
    alert("Select at least one client");
    return;
  }

  selected.forEach(box=>{

    const client = bulkClients.find(c => c.id === box.value);

    if(client?.phones?.[0]){

      const url =
        "https://wa.me/" +
        client.phones[0] +
        "?text=" +
        encodeURIComponent(message.replace("{name}", client.fullName));

      window.open(url, "_blank");
    }

  });

}

function sendBulkEmail(){

  const message = document.getElementById("bulkMessage").value;

  if(!message){
    alert("Please write a message");
    return;
  }

  const selected = document.querySelectorAll(".bulkCheckbox:checked");

  if(selected.length === 0){
    alert("Select at least one client");
    return;
  }

  selected.forEach(box=>{

    const client = bulkClients.find(c => c.id === box.value);

    if(client?.email){

      const subject = "Important Update";
      const body = message.replace("{name}", client.fullName);

      window.open(
        "mailto:" + client.email +
        "?subject=" + encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(body)
      );

    }

  });

}

function deleteClient(clientId){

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

      alert("Client deleted successfully.");

      document.getElementById("clientDetails").innerHTML = "";
      document.getElementById("folderSection").classList.add("hidden");

      loadDashboard();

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

  const snapshot = await db.collection("clients").get();

  const tbody = document.querySelector("#registrationTable tbody");
  tbody.innerHTML = "";

  snapshot.forEach(doc => {

    const d = doc.data();

    if(!d.createdAt) return;

    const created = d.createdAt.toDate();

    if(startDate && (created < startDate || created > endDate)) return;

    const dob = d.birthday ? new Date(d.birthday).toLocaleDateString() : "";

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

document.getElementById("newReadingCount").value="";

loadClient(id);

});

});

}

function toggleMatchMakingUI(folderName){

let box=document.getElementById("matchMakingFolderCreator");

if(folderName==="MatchMaking"){
box.style.display="block";
}else{
box.style.display="none";
}

}



function createMatchMakingFolder(){

if(!currentClientId){
alert("Select client first");
return;
}

let folderName=document.getElementById("newSubFolderName").value.trim();

if(!folderName){
alert("Enter folder name");
return;
}

db.collection("clients").doc(currentClientId).get().then(doc=>{

let clientName=doc.data().fullName;

let path="clients/"+clientName+"/MatchMaking/"+folderName+"/.keep";

let blob=new Blob(["folder"]);

storage.ref(path).put(blob).then(()=>{

alert("Folder created successfully");

document.getElementById("newSubFolderName").value="";

loadFolder("MatchMaking");

});

});

}

function loadSubFolder(path){

currentSubFolder = path;

let list=document.getElementById("filesList");
list.innerHTML="Loading...";

storage.ref(path).listAll().then(result=>{

list.innerHTML="";

/* -------- Files -------- */

result.items.forEach(file=>{

file.getDownloadURL().then(url=>{

list.innerHTML+=`
<div class="file-item">

<a href="${url}" target="_blank">${file.name}</a>

<button onclick="deleteFile('${file.fullPath}')" 
style="margin-left:10px;background:#ef4444;color:white;">
Delete
</button>

</div>
`;

});

});

});

}

function deleteFile(path){

if(!confirm("Delete this file?")) return;

storage.ref(path).delete().then(()=>{

alert("File deleted");

if(currentSubFolder){
loadSubFolder(currentSubFolder);
}else{
let folder=document.getElementById("folderSelect").value;
loadFolder(folder);
}

});

}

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

function saveTask(){

if(!selectedClientId){
alert("Please select client from suggestion list");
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
return;
}

db.collection("tasks").add({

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

})
.then(()=>{

alert("Task saved successfully");

closeTaskForm();

/* reset form */

document.getElementById("taskClient").value="";
document.getElementById("taskPerson").value="";
document.getElementById("taskAmount").value="";
document.getElementById("taskDueDate").value="";
selectedClientId = null;

loadTasks();

});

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

db.collection("clients").get().then(snapshot=>{

box.innerHTML="";

snapshot.forEach(doc=>{

const d = doc.data();

if(!d.fullName) return;

if(d.fullName.toLowerCase().includes(text.toLowerCase())){

box.innerHTML += `
<div class="suggest-item"
onclick="selectClient('${doc.id}','${d.fullName}')">

${d.fullName.replaceAll("_"," ")}

</div>
`;

}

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
