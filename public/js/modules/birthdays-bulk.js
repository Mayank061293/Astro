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

  getAllClientsCached().then(clients=>{
    let found = false;
    listBox.innerHTML = "";

    clients.forEach(d=>{
      if(!d.birthday) return;

      const dob = parseAppDate(d.birthday);
      if(!dob) return;

      const day = dob.getDate();
      const month = dob.getMonth() + 1;

      if(day === todayDay && month === todayMonth){
        found = true;

        listBox.innerHTML += `
          <div class="card" style="margin-top:10px;">
            <h4>${d.fullName}</h4>
            <p>${d.city || ""}</p>
            <button onclick="sendBirthdayWhatsApp('${d.id}')">
              WhatsApp Wish
            </button>
            <button onclick="sendBirthdayEmail('${d.id}')">
              Email Wish
            </button>
          </div>
        `;
      }
    });

    if(!found){
      listBox.innerHTML = "No birthdays today";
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

    const firstName = String(d.fullName || "").trim().split(/\s+/)[0] || "Ji";

    const message =
      "Namaskar " + firstName + " Ji,\n\n" +
      "Wishing you a very Happy Birthday!\n\n" +
      "May this year bring you success, happiness and positivity.\n\n" +
      "Regards,\nBharat Patni Astrology";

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

    const subject = "Happy Birthday";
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

  getAllClientsCached().then(clients=>{

    listBox.innerHTML = "";

    clients.forEach(d=>{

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
        bulkClients.push(d);

        listBox.innerHTML += `
          <div style="margin-bottom:5px;">
            <input type="checkbox"
                   class="bulkCheckbox"
                   value="${d.id}"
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
      const firstName = String(client.fullName || "").trim().split(/\s+/)[0] || "Ji";
      const url =
        "https://wa.me/" +
        client.phones[0] +
        "?text=" +
        encodeURIComponent(message.replaceAll("{name}", `${firstName} Ji`));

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
