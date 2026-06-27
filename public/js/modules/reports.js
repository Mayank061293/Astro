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

  getAllClientsCached().then(clients=>{

    clients.forEach(d=>{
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

  getAllClientsCached().then(clients=>{

    clients.forEach(d=>{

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

/* ================= INVOICING & ACCOUNTING ================= */

let invoiceClientCache = [];
let invoiceCache = [];
let accountingLedgerCache = [];
let accountingLoadPromise = null;
let accountingLoadedAt = 0;
const ACCOUNTING_CACHE_TTL = 30000;

function formatInr(value){
  return "₹" + Number(value || 0).toLocaleString("en-IN");
}

function formatInrClean(value){
  return "INR " + Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits:2 });
}

formatInr = formatInrClean;

function parsePaymentDate(value){
  if(value?.toDate) return value.toDate();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function invoiceNumber(){
  const date = new Date();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `BPA-INV-${y}${m}${d}-${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

async function loadInvoiceClients(){
  const select = document.getElementById("invoiceClientSelect");
  if(!select) return;
  invoiceClientCache = await getAllClientsCached();
  invoiceClientCache.sort((a, b) => String(a.fullName || "").localeCompare(String(b.fullName || ""), undefined, { sensitivity:"base" }));
  select.innerHTML = `<option value="">Select client</option>` + invoiceClientCache.map(client => `
    <option value="${client.id}">${client.fullName || "Unnamed Client"}${client.phones?.[0] ? " | " + client.phones[0] : ""}</option>
  `).join("");
}

async function createInvoice(){
  const clientId = document.getElementById("invoiceClientSelect")?.value || "";
  const service = (document.getElementById("invoiceService")?.value || "Astrology Consultation").trim();
  const subtotal = Number(document.getElementById("invoiceAmount")?.value || 0);
  const discount = Math.max(0, Number(document.getElementById("invoiceDiscount")?.value || 0));
  const taxRate = Math.max(0, Number(document.getElementById("invoiceTaxRate")?.value || 0));
  const dueDate = document.getElementById("invoiceDueDate")?.value || "";
  const notes = (document.getElementById("invoiceNotes")?.value || "").trim();

  if(!clientId){
    alert("Select client first");
    return;
  }
  if(!subtotal || subtotal <= 0){
    alert("Enter invoice amount");
    return;
  }
  if(discount > subtotal){
    alert("Discount amount se zyada nahi ho sakta.");
    return;
  }

  const client = invoiceClientCache.find(item => item.id === clientId) || {};
  const taxableAmount = Math.max(0, subtotal - discount);
  const taxAmount = Number((taxableAmount * taxRate / 100).toFixed(2));
  const amount = Number((taxableAmount + taxAmount).toFixed(2));
  await db.collection("invoices").add({
    invoiceNumber:invoiceNumber(),
    clientId,
    clientName:client.fullName || "",
    clientPhone:client.phones?.[0] || "",
    clientEmail:client.email || "",
    service,
    subtotal,
    discount,
    taxRate,
    taxAmount,
    amount,
    paidAmount:0,
    balance:amount,
    status:"Unpaid",
    issueDate:new Date(),
    dueDate:dueDate || "",
    notes,
    createdAt:firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt:firebase.firestore.FieldValue.serverTimestamp()
  });

  document.getElementById("invoiceAmount").value = "";
  document.getElementById("invoiceDiscount").value = "";
  document.getElementById("invoiceTaxRate").value = "";
  document.getElementById("invoiceNotes").value = "";
  alert("Invoice created");
  loadInvoicesAndAccounting(true);
}

async function loadInvoicesAndAccounting(forceRefresh = false){
  if(accountingLoadPromise){
    return accountingLoadPromise;
  }
  if(!forceRefresh && accountingLoadedAt && Date.now() - accountingLoadedAt < ACCOUNTING_CACHE_TTL){
    renderAccountingSummary();
    renderInvoiceList();
    return;
  }
  accountingLoadPromise = loadInvoicesAndAccountingInner()
    .finally(() => {
      accountingLoadedAt = Date.now();
      accountingLoadPromise = null;
    });
  return accountingLoadPromise;
}

async function loadInvoicesAndAccountingInner(){
  await loadInvoiceClients();
  const list = document.getElementById("invoiceList");
  if(list) list.innerHTML = "Loading invoices...";

  const snapshot = await db.collection("invoices").get();
  invoiceCache = snapshot.docs.map(doc => ({ id:doc.id, ...doc.data() }))
    .sort((a, b) => parsePaymentDate(b.issueDate) - parsePaymentDate(a.issueDate));

  const clients = await getAllClientsCached();
  accountingLedgerCache = [];
  clients.forEach(client => {
    (client.payments || []).forEach(payment => {
      accountingLedgerCache.push({
        type:"Payment",
        clientName:client.fullName || "",
        amount:Number(payment.amount || 0),
        mode:payment.mode || payment.paymentMethod || "-",
        transactionId:payment.transactionId || "-",
        date:parsePaymentDate(payment.date)
      });
    });
  });

  renderAccountingSummary();
  renderInvoiceList();
}

function renderAccountingSummary(){
  const box = document.getElementById("accountingSummary");
  if(!box) return;
  const invoiceTotal = invoiceCache.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const receivedTotal = accountingLedgerCache.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const outstandingTotal = invoiceCache.reduce((sum, item) => sum + Number(item.balance ?? item.amount ?? 0), 0);
  const unpaidCount = invoiceCache.filter(item => item.status !== "Paid").length;
  box.innerHTML = `
    <div class="accounting-summary-card"><span>Total Invoiced</span><strong>${formatInr(invoiceTotal)}</strong></div>
    <div class="accounting-summary-card"><span>Total Received</span><strong>${formatInr(receivedTotal)}</strong></div>
    <div class="accounting-summary-card"><span>Outstanding</span><strong>${formatInr(outstandingTotal)}</strong></div>
    <div class="accounting-summary-card"><span>Unpaid Invoices</span><strong>${unpaidCount}</strong></div>
  `;
}

function renderInvoiceList(){
  const list = document.getElementById("invoiceList");
  if(!list) return;
  if(!invoiceCache.length){
    list.innerHTML = `<p class="subtitle">No invoices yet.</p>`;
    return;
  }

  list.innerHTML = invoiceCache.map(invoice => `
    <div class="invoice-item">
      <div>
        <strong>${invoice.invoiceNumber || "-"}</strong>
        <span>${invoice.clientName || "-"} | ${invoice.service || "-"} | ${formatInr(invoice.amount)}</span>
        <small>Status: ${invoice.status || "Unpaid"} | Due: ${invoice.dueDate || "-"} | Tax: ${Number(invoice.taxRate || 0)}%</small>
      </div>
      <div class="file-action-group">
        <button type="button" onclick="printInvoice('${invoice.id}')">Print</button>
        ${invoice.status === "Paid" ? "" : `<button type="button" onclick="markInvoicePaid('${invoice.id}')">Mark Paid</button>`}
        <button type="button" onclick="deleteInvoice('${invoice.id}')" style="background:#ef4444;color:white;">Delete</button>
      </div>
    </div>
  `).join("");
}

async function markInvoicePaid(invoiceId){
  const invoice = invoiceCache.find(item => item.id === invoiceId);
  if(!invoice) return;
  const mode = prompt("Payment mode", "UPI") || "UPI";
  const transactionId = prompt("Transaction ID / Reference", "") || "";
  const paidAt = new Date();

  await db.collection("invoices").doc(invoiceId).set({
    paidAmount:Number(invoice.amount || 0),
    balance:0,
    status:"Paid",
    paidAt,
    paymentMode:mode,
    transactionId,
    updatedAt:firebase.firestore.FieldValue.serverTimestamp()
  }, { merge:true });

  if(invoice.clientId){
    await db.collection("clients").doc(invoice.clientId).update({
      payments:firebase.firestore.FieldValue.arrayUnion({
        amount:Number(invoice.amount || 0),
        mode,
        transactionId,
        invoiceId,
        invoiceNumber:invoice.invoiceNumber || "",
        date:paidAt
      })
    });
    if(typeof invalidateClientsCache === "function") invalidateClientsCache();
  }

  loadInvoicesAndAccounting(true);
  if(typeof loadDashboard === "function") loadDashboard(true);
}

async function deleteInvoice(invoiceId){
  if(!confirm("Delete this invoice?")) return;
  await db.collection("invoices").doc(invoiceId).delete();
  loadInvoicesAndAccounting(true);
}

function printInvoice(invoiceId){
  const invoice = invoiceCache.find(item => item.id === invoiceId);
  if(!invoice) return;
  const issueDate = parsePaymentDate(invoice.issueDate).toLocaleDateString("en-IN");
  const subtotal = Number(invoice.subtotal ?? invoice.amount ?? 0);
  const discount = Number(invoice.discount || 0);
  const taxRate = Number(invoice.taxRate || 0);
  const taxAmount = Number(invoice.taxAmount || 0);
  const html = `
    <html>
    <head>
      <title>${invoice.invoiceNumber}</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;padding:30px;color:#111827}
        .invoice{max-width:760px;margin:auto;border:2px solid #d9b36c;padding:26px;border-radius:12px}
        h1{color:#c97809;margin:0 0 8px}
        table{width:100%;border-collapse:collapse;margin-top:22px}
        th,td{border:1px solid #e5d4ad;padding:10px;text-align:left}
        .right{text-align:right}
        .muted{color:#64748b}
      </style>
    </head>
    <body>
      <div class="invoice">
        <h1>Bharat Patni Astrologer</h1>
        <p class="muted">Invoice: <b>${invoice.invoiceNumber || "-"}</b></p>
        <p><b>Client:</b> ${invoice.clientName || "-"}</p>
        <p><b>Phone:</b> ${invoice.clientPhone || "-"}</p>
        <p><b>Issue Date:</b> ${issueDate} &nbsp; <b>Due Date:</b> ${invoice.dueDate || "-"}</p>
        <table>
          <tr><th>Particulars</th><th class="right">Amount</th></tr>
          <tr><td>${invoice.service || "Astrology Consultation"}</td><td class="right">${formatInr(subtotal)}</td></tr>
          <tr><td>Discount</td><td class="right">-${formatInr(discount)}</td></tr>
          <tr><td>Tax / GST (${taxRate}%)</td><td class="right">${formatInr(taxAmount)}</td></tr>
          <tr><th>Total</th><th class="right">${formatInr(invoice.amount)}</th></tr>
          <tr><th>Balance</th><th class="right">${formatInr(invoice.balance ?? invoice.amount ?? 0)}</th></tr>
          <tr><th>Status</th><th class="right">${invoice.status || "Unpaid"}</th></tr>
        </table>
        ${invoice.notes ? `<p><b>Notes:</b> ${invoice.notes}</p>` : ""}
        <p><b>Bank / UPI:</b> BHARATPAT.09@idfcbank / vedicastrologer@kotak</p>
        <p class="muted">Thank you.</p>
      </div>
      <script>window.print();<\/script>
    </body>
    </html>
  `;
  const win = window.open("", "_blank");
  win.document.write(html);
  win.document.close();
}

function csvEscape(value){
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function downloadRowsAsCsv(filename, rows){
  const csv = rows.map(row => row.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([csv], { type:"text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

function downloadInvoiceCsv(){
  const rows = [["Invoice No","Client","Service","Subtotal","Discount","Tax Rate","Tax Amount","Amount","Paid","Balance","Status","Issue Date","Due Date","Transaction ID","Notes"]];
  invoiceCache.forEach(invoice => rows.push([
    invoice.invoiceNumber || "",
    invoice.clientName || "",
    invoice.service || "",
    invoice.subtotal ?? invoice.amount ?? 0,
    invoice.discount || 0,
    invoice.taxRate || 0,
    invoice.taxAmount || 0,
    invoice.amount || 0,
    invoice.paidAmount || 0,
    invoice.balance ?? invoice.amount ?? 0,
    invoice.status || "Unpaid",
    parsePaymentDate(invoice.issueDate).toLocaleDateString("en-IN"),
    invoice.dueDate || "",
    invoice.transactionId || "",
    invoice.notes || ""
  ]));
  downloadRowsAsCsv("invoices_" + new Date().toISOString().slice(0,10) + ".csv", rows);
}

function downloadAccountingLedgerCsv(){
  const rows = [["Date","Type","Client","Amount","Mode","Transaction ID"]];
  accountingLedgerCache.forEach(item => rows.push([
    item.date.toLocaleDateString("en-IN"),
    item.type,
    item.clientName,
    item.amount,
    item.mode,
    item.transactionId
  ]));
  downloadRowsAsCsv("accounting_ledger_" + new Date().toISOString().slice(0,10) + ".csv", rows);
}

/*----------------Birthday------------*/

