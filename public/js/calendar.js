function loadCalendar(){

const calendarEl = document.getElementById("calendarView");

if(!calendarEl) return;

const calendar = new FullCalendar.Calendar(calendarEl, {

initialView: 'dayGridMonth',
height: 650,

displayEventTime:false,

headerToolbar:{
left:'prev,next today',
center:'title',
right:'dayGridMonth,timeGridWeek'
},

/* EVENT CLICK → OPEN CLIENT */

eventClick:function(info){

let clientId = info.event.extendedProps.clientId;

if(clientId){

showSection("client");

setTimeout(()=>{
openClient(clientId);
},200);

}

},

/* LOAD EVENTS */

events: async function(fetchInfo, successCallback){

let events = [];

/* LOAD TASKS */

let snapshot = await db.collection("tasks").get();

snapshot.forEach(doc=>{

let d = doc.data();

if(d.dueDate){

let today = new Date();

let dueDate = new Date(d.dueDate);

let color = "#f59e0b";

/* OVERDUE CHECK */

if(d.status !== "Completed" && dueDate < today){
color = "#ef4444";
}

events.push({
title: d.taskType + " - " + (d.clientName || ""),
start: d.dueDate,
color: color,
clientId: d.clientId
});

/* PAYMENT REMINDER */

if(d.paymentStatus === "Pending" && d.amount > 0){

events.push({
title: "💰 Payment Pending - " + (d.clientName || ""),
start: d.dueDate,
color:"#22c55e",
clientId: d.clientId
});

}

}

});

/* LOAD BIRTHDAYS */

let clientSnapshot = await db.collection("clients").get();

clientSnapshot.forEach(doc=>{

let d = doc.data();

if(d.birthday){

let dob = d.birthday.toDate ? d.birthday.toDate() : new Date(d.birthday);

let thisYear = new Date().getFullYear();

let birthdayDate = new Date(thisYear, dob.getMonth(), dob.getDate());

events.push({
title:"🎂 " + d.fullName,
start:birthdayDate,
color:"#ef4444",
clientId: doc.id
});

}

});

successCallback(events);

}

});

calendar.render();

}