let accountInvoices = [];
let accountPayments = [];
let accountReceipts = [];
let accountClients = [];

function accountMoney(value){
  return "INR " + Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits:2 });
}

function accountEscape(value){
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function accountDate(value){
  if(value?.toDate) return value.toDate();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function accountTodayInput(){
  return new Date().toISOString().slice(0, 10);
}

function showAccountTab(tab){
  document.querySelectorAll(".account-tabs button").forEach(btn => btn.classList.remove("active"));
  const labels = {dashboard:0, invoice:1, payment:2, outstanding:3, ledger:4, reports:5, tally:6};
  document.querySelectorAll(".account-tabs button")[labels[tab] || 0]?.classList.add("active");
  ["Dashboard","Invoice","Payment","Outstanding","Ledger","Reports","Tally"].forEach(name => {
    document.getElementById(`account${name}Panel`)?.classList.toggle("hidden", name.toLowerCase() !== tab);
  });
}

function accountInvoiceNumber(){
  const now = new Date();
  return `BPA-INV-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,"0")}${String(now.getDate()).padStart(2,"0")}-${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

function accountReceiptNumber(){
  const now = new Date();
  return `BPA-RCPT-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,"0")}${String(now.getDate()).padStart(2,"0")}-${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

function accountStatusClass(status){
  const clean = String(status || "Unpaid").toLowerCase();
  if(clean.includes("cancel")) return "cancelled";
  if(clean.includes("settled")) return "settled";
  if(clean.includes("partial")) return "partial";
  if(clean.includes("paid")) return "paid";
  return "unpaid";
}

function accountStatusPill(status){
  const label = status || "Unpaid";
  return `<span class="account-status-pill ${accountStatusClass(label)}">${accountEscape(label)}</span>`;
}

function accountInvoiceDueLabel(invoice){
  const due = String(invoice.dueDate || "").trim();
  if(!due) return "-";
  const dueDate = new Date(due);
  const isOverdue = Number(invoice.outstandingAmount ?? invoice.balance ?? 0) > 0
    && !Number.isNaN(dueDate.getTime())
    && dueDate < new Date(new Date().toISOString().slice(0, 10));
  return `<span class="${isOverdue ? "account-due-overdue" : ""}">${accountEscape(due)}${isOverdue ? " overdue" : ""}</span>`;
}

async function loadAccountsModule(force = false){
  await loadInvoiceClients();
  accountClients = invoiceClientCache || await getAllClientsCached();
  const [invoiceSnap, paymentSnap, receiptSnap] = await Promise.all([
    db.collection("invoices").get(),
    db.collection("payments").get(),
    db.collection("receipts").get()
  ]);
  accountInvoices = invoiceSnap.docs.map(doc => ({ id:doc.id, ...doc.data() })).sort((a,b)=> accountDate(b.createdAt || b.issueDate) - accountDate(a.createdAt || a.issueDate));
  invoiceCache = accountInvoices;
  accountPayments = paymentSnap.docs.map(doc => ({ id:doc.id, ...doc.data() })).sort((a,b)=> accountDate(b.createdAt || b.paymentDate) - accountDate(a.createdAt || a.paymentDate));
  accountReceipts = receiptSnap.docs.map(doc => ({ id:doc.id, ...doc.data() }));
  renderAccountingSummary();
  renderInvoiceList();
  renderPaymentInvoiceSelect();
  renderOutstandingReport();
  renderLedgerClientSelect();
  renderClientLedger();
  renderAccountReports();
  const paymentDate = document.getElementById("paymentDate");
  if(paymentDate && !paymentDate.value) paymentDate.value = accountTodayInput();
}

async function createInvoice(){
  if(!requirePermission("accounts:write")) return;
  const clientId = document.getElementById("invoiceClientSelect")?.value || "";
  const serviceType = document.getElementById("invoiceServiceType")?.value || "Consultation";
  const serviceDescription = (document.getElementById("invoiceService")?.value || serviceType).trim();
  const billAmount = Number(document.getElementById("invoiceAmount")?.value || 0);
  const discountAmount = Math.max(0, Number(document.getElementById("invoiceDiscount")?.value || 0));
  const astrologerName = (document.getElementById("invoiceAstrologer")?.value || "").trim();
  const dueDate = document.getElementById("invoiceDueDate")?.value || "";
  const notes = (document.getElementById("invoiceNotes")?.value || "").trim();
  if(!clientId) return alert("Client select kijiye.");
  if(!billAmount || billAmount <= 0) return alert("Amount positive hona chahiye.");
  if(discountAmount > billAmount) return alert("Discount bill amount se zyada nahi ho sakta.");
  const client = invoiceClientCache.find(item => item.id === clientId) || {};
  const finalAmount = Number((billAmount - discountAmount).toFixed(2));
  const invoiceData = {
    invoiceNumber:accountInvoiceNumber(),
    invoiceDate:accountTodayInput(),
    clientId,
    clientName:client.fullName || client.customerName || "",
    clientMobile:client.phones?.[0] || client.mobile || "",
    clientPhone:client.phones?.[0] || client.mobile || "",
    clientEmail:client.email || "",
    serviceType,
    serviceDescription,
    service:serviceDescription,
    astrologerName,
    appointmentId:"",
    kundliReportId:"",
    billAmount,
    subtotal:billAmount,
    discountAmount,
    discount:discountAmount,
    finalAmount,
    amount:finalAmount,
    paidAmount:0,
    outstandingAmount:finalAmount,
    balance:finalAmount,
    status:"Unpaid",
    dueDate,
    notes,
    createdAt:firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt:firebase.firestore.FieldValue.serverTimestamp(),
    createdBy:window.currentAdminUser?.email || ""
  };
  const doc = await db.collection("invoices").add(invoiceData);
  await addAccountLedger({ clientId, clientName:invoiceData.clientName, invoiceId:doc.id, date:new Date(), particular:`Invoice ${invoiceData.invoiceNumber}`, invoiceAmount:finalAmount, paymentReceived:0, discount:discountAmount, balance:finalAmount, status:"Unpaid" });
  await enqueueTally("invoice", doc.id, "create", invoiceData);
  await logAuditEvent("invoice.created", { clientId, clientName:invoiceData.clientName, targetType:"invoice", targetPath:`invoices/${doc.id}`, metadata:{ invoiceNumber:invoiceData.invoiceNumber, amount:finalAmount } });
  ["invoiceAmount","invoiceDiscount","invoiceService","invoiceNotes"].forEach(id => { const el = document.getElementById(id); if(el) el.value = ""; });
  notify("Invoice created.", "success");
  loadAccountsModule(true);
}

function renderAccountingSummary(){
  const box = document.getElementById("accountingSummary");
  if(!box) return;
  const activeInvoices = accountInvoices.filter(inv => inv.status !== "Cancelled");
  const totalInvoiced = activeInvoices.reduce((sum, inv) => sum + Number(inv.finalAmount ?? inv.amount ?? 0), 0);
  const received = accountPayments.reduce((sum, pay) => sum + Number(pay.amountReceived || 0), 0);
  const discount = activeInvoices.reduce((sum, inv) => sum + Number(inv.discountAmount || inv.discount || 0), 0);
  const outstanding = activeInvoices.reduce((sum, inv) => sum + Number(inv.outstandingAmount ?? inv.balance ?? 0), 0);
  box.innerHTML = `
    <div class="accounting-summary-card"><span>Total Bills</span><strong>${accountMoney(totalInvoiced)}</strong></div>
    <div class="accounting-summary-card"><span>Total Received</span><strong>${accountMoney(received)}</strong></div>
    <div class="accounting-summary-card"><span>Total Discount</span><strong>${accountMoney(discount)}</strong></div>
    <div class="accounting-summary-card"><span>Outstanding / बाकी</span><strong>${accountMoney(outstanding)}</strong></div>
  `;
}

function renderInvoiceList(){
  const list = document.getElementById("invoiceList");
  if(!list) return;
  if(!accountInvoices.length){
    list.innerHTML = `<p class="subtitle">No invoices yet.</p>`;
    return;
  }
  list.innerHTML = accountInvoices.map(invoice => `
    <div class="invoice-item">
      <div>
        <strong>${invoice.invoiceNumber || "-"}</strong>
        <span>${invoice.clientName || "-"} | ${invoice.serviceType || invoice.service || "-"} | ${accountMoney(invoice.finalAmount ?? invoice.amount)}</span>
        <small>Status: ${invoice.status || "Unpaid"} | Paid: ${accountMoney(invoice.paidAmount)} | Outstanding: ${accountMoney(invoice.outstandingAmount ?? invoice.balance)}</small>
      </div>
      <div class="file-action-group">
        <button type="button" onclick="printInvoice('${invoice.id}')">Print Bill</button>
        ${["Paid","Settled / Discount Closed","Cancelled"].includes(invoice.status) ? "" : `<button type="button" onclick="selectInvoiceForPayment('${invoice.id}')">Receive</button>`}
        ${invoice.status === "Cancelled" ? "" : `<button type="button" onclick="cancelInvoice('${invoice.id}')" style="background:#ef4444;color:white;">Cancel</button>`}
      </div>
    </div>
  `).join("");
}

function renderPaymentInvoiceSelect(){
  const select = document.getElementById("paymentInvoiceSelect");
  if(!select) return;
  const payable = accountInvoices.filter(inv => !["Paid","Settled / Discount Closed","Cancelled"].includes(inv.status));
  select.innerHTML = `<option value="">Select invoice</option>` + payable.map(inv => `<option value="${inv.id}">${inv.invoiceNumber} | ${inv.clientName} | Due ${accountMoney(inv.outstandingAmount ?? inv.balance)}</option>`).join("");
}

function selectInvoiceForPayment(invoiceId){
  showAccountTab("payment");
  const select = document.getElementById("paymentInvoiceSelect");
  if(select) select.value = invoiceId;
  updatePaymentInvoiceSummary();
}

function updatePaymentInvoiceSummary(){
  const invoice = accountInvoices.find(inv => inv.id === document.getElementById("paymentInvoiceSelect")?.value);
  const box = document.getElementById("paymentInvoiceSummary");
  if(!box) return;
  if(!invoice){
    box.textContent = "Select invoice.";
    return;
  }
  const finalAmount = Number(invoice.finalAmount ?? invoice.amount ?? 0);
  const paid = Number(invoice.paidAmount || 0);
  const outstanding = Number(invoice.outstandingAmount ?? invoice.balance ?? finalAmount);
  box.textContent = `Bill: ${accountMoney(finalAmount)} | Paid: ${accountMoney(paid)} | Outstanding: ${accountMoney(outstanding)}`;
  const input = document.getElementById("paymentReceiveAmount");
  if(input && !input.value) input.value = outstanding;
}

async function receiveInvoicePayment(){
  if(!requirePermission("accounts:write")) return;
  const invoice = accountInvoices.find(inv => inv.id === document.getElementById("paymentInvoiceSelect")?.value);
  if(!invoice) return alert("Invoice select kijiye.");
  const amount = Number(document.getElementById("paymentReceiveAmount")?.value || 0);
  if(!amount || amount <= 0) return alert("Negative/zero payment allowed nahi hai.");
  const outstandingBefore = Number(invoice.outstandingAmount ?? invoice.balance ?? invoice.finalAmount ?? invoice.amount ?? 0);
  if(amount > outstandingBefore && !confirm("Payment outstanding se zyada hai. Advance payment confirm karna hai?")){
    return;
  }
  const remaining = Number((outstandingBefore - amount).toFixed(2));
  let settlementDiscount = 0;
  let finalStatus = remaining <= 0 ? "Paid" : "Partially Paid";
  let finalOutstanding = Math.max(0, remaining);
  if(remaining > 0){
    const choice = prompt(`${accountMoney(remaining)} अभी बाकी है। Type 1 for Outstanding, 2 for Discount Settlement, Cancel to stop.`, "1");
    if(choice === null) return;
    if(String(choice).trim() === "2"){
      settlementDiscount = remaining;
      finalOutstanding = 0;
      finalStatus = "Settled / Discount Closed";
    }else{
      finalStatus = "Partially Paid";
    }
  }
  const paymentDate = document.getElementById("paymentDate")?.value || accountTodayInput();
  const mode = document.getElementById("paymentModeSelect")?.value || "UPI";
  const transactionId = document.getElementById("paymentTransactionId")?.value || "";
  const receivedBy = document.getElementById("paymentReceivedBy")?.value || window.currentAdminUser?.displayName || "Bharat Patni";
  const note = document.getElementById("paymentNote")?.value || "";
  const receiptNumber = accountReceiptNumber();
  const paymentRef = db.collection("payments").doc();
  const receiptRef = db.collection("receipts").doc();
  const paidAmount = Number(invoice.paidAmount || 0) + amount;
  const discountTotal = Number(invoice.discountAmount || invoice.discount || 0) + settlementDiscount;
  await paymentRef.set({
    paymentId:paymentRef.id,
    receiptId:receiptRef.id,
    invoiceId:invoice.id,
    clientId:invoice.clientId,
    amountReceived:amount,
    paymentMode:mode,
    transactionId,
    paymentDate,
    note,
    receivedBy,
    createdAt:firebase.firestore.FieldValue.serverTimestamp()
  });
  await db.collection("invoices").doc(invoice.id).set({
    paidAmount,
    discountAmount:discountTotal,
    discount:discountTotal,
    outstandingAmount:finalOutstanding,
    balance:finalOutstanding,
    status:finalStatus,
    updatedAt:firebase.firestore.FieldValue.serverTimestamp()
  }, { merge:true });
  const receiptData = buildReceiptData(invoice, { amount, mode, transactionId, paymentDate, receivedBy, settlementDiscount, finalOutstanding, receiptNumber });
  await receiptRef.set({
    receiptId:receiptRef.id,
    receiptNumber,
    invoiceId:invoice.id,
    paymentId:paymentRef.id,
    clientId:invoice.clientId,
    language:"both",
    pdfUrl:"",
    receiptData,
    createdAt:firebase.firestore.FieldValue.serverTimestamp(),
    createdBy:window.currentAdminUser?.email || ""
  });
  if(settlementDiscount > 0){
    await db.collection("discount_settlements").add({ invoiceId:invoice.id, clientId:invoice.clientId, amount:settlementDiscount, createdAt:firebase.firestore.FieldValue.serverTimestamp(), createdBy:window.currentAdminUser?.email || "" });
  }
  await addAccountLedger({ clientId:invoice.clientId, clientName:invoice.clientName, invoiceId:invoice.id, paymentId:paymentRef.id, receiptId:receiptRef.id, date:new Date(paymentDate), particular:`Receipt ${receiptNumber}`, invoiceAmount:0, paymentReceived:amount, discount:settlementDiscount, balance:finalOutstanding, status:finalStatus });
  await enqueueTally("payment", paymentRef.id, "create", { invoiceId:invoice.id, amount });
  await enqueueTally("receipt", receiptRef.id, "create", receiptData);
  await logAuditEvent("payment.received", { clientId:invoice.clientId, clientName:invoice.clientName, targetType:"payment", targetPath:`payments/${paymentRef.id}`, metadata:{ amount, invoiceNumber:invoice.invoiceNumber, status:finalStatus } });
  notify("Payment saved and receipt generated.", "success");
  printReceipt(receiptData);
  loadAccountsModule(true);
}

function buildReceiptData(invoice, payment){
  const billAmount = Number(invoice.finalAmount ?? invoice.amount ?? 0);
  return {
    companyName:"Bharat Patni Astrologer",
    receiptNumber:payment.receiptNumber,
    receiptDate:payment.paymentDate,
    clientName:invoice.clientName || "",
    mobile:invoice.clientMobile || invoice.clientPhone || "",
    invoiceNumber:invoice.invoiceNumber || "",
    serviceName:invoice.serviceType || invoice.service || "",
    billAmount,
    receivedAmount:payment.amount,
    discountAmount:payment.settlementDiscount || 0,
    outstandingAmount:payment.finalOutstanding || 0,
    paymentMode:payment.mode,
    transactionId:payment.transactionId,
    receivedBy:payment.receivedBy,
    footerNote:"Thank You / धन्यवाद"
  };
}

function printReceipt(receipt){
  const html = `<html><head><title>${receipt.receiptNumber}</title><style>body{font-family:Arial,'Nirmala UI',sans-serif;padding:24px}.receipt{max-width:760px;margin:auto;border:2px solid #d9b36c;padding:24px;border-radius:12px}h1{color:#b36915}table{width:100%;border-collapse:collapse}td{border:1px solid #ddd;padding:9px}.right{text-align:right}.muted{color:#64748b}</style></head><body><div class="receipt">
  <h1>Bharat Patni Astrologer</h1><h2>Receipt / रसीद</h2>
  <table>
  <tr><td>Receipt No. / रसीद संख्या</td><td>${receipt.receiptNumber}</td></tr>
  <tr><td>Date / दिनांक</td><td>${receipt.receiptDate}</td></tr>
  <tr><td>Client Name / ग्राहक का नाम</td><td>${receipt.clientName}</td></tr>
  <tr><td>Mobile Number / मोबाइल नंबर</td><td>${receipt.mobile}</td></tr>
  <tr><td>Service / सेवा</td><td>${receipt.serviceName}</td></tr>
  <tr><td>Total Bill Amount / कुल बिल राशि</td><td class="right">${accountMoney(receipt.billAmount)}</td></tr>
  <tr><td>Received Amount / प्राप्त राशि</td><td class="right">${accountMoney(receipt.receivedAmount)}</td></tr>
  <tr><td>Discount / Settlement / छूट</td><td class="right">${accountMoney(receipt.discountAmount)}</td></tr>
  <tr><td>Outstanding Amount / बाकी राशि</td><td class="right">${accountMoney(receipt.outstandingAmount)}</td></tr>
  <tr><td>Payment Mode / भुगतान माध्यम</td><td>${receipt.paymentMode}</td></tr>
  <tr><td>Transaction ID</td><td>${receipt.transactionId || "-"}</td></tr>
  <tr><td>Received By / प्राप्तकर्ता</td><td>${receipt.receivedBy}</td></tr>
  </table><p class="muted">Full payment, partial payment, settlement, and outstanding are shown above.</p><h3>Thank You / धन्यवाद</h3>
  </div><script>window.print();<\/script></body></html>`;
  const win = window.open("", "_blank");
  win.document.write(html);
  win.document.close();
}

/* Polished accounting UI overrides. Keep these after legacy functions. */
function renderAccountingSummary(){
  const box = document.getElementById("accountingSummary");
  if(!box) return;
  const activeInvoices = accountInvoices.filter(inv => inv.status !== "Cancelled");
  const totalInvoiced = activeInvoices.reduce((sum, inv) => sum + Number(inv.finalAmount ?? inv.amount ?? 0), 0);
  const received = accountPayments.reduce((sum, pay) => sum + Number(pay.amountReceived || 0), 0);
  const discount = activeInvoices.reduce((sum, inv) => sum + Number(inv.discountAmount || inv.discount || 0), 0);
  const outstanding = activeInvoices.reduce((sum, inv) => sum + Number(inv.outstandingAmount ?? inv.balance ?? 0), 0);
  const unpaidCount = activeInvoices.filter(inv => Number(inv.outstandingAmount ?? inv.balance ?? 0) > 0).length;
  box.innerHTML = `
    <div class="accounting-summary-card"><span>Total Bills</span><strong>${accountMoney(totalInvoiced)}</strong><small>${activeInvoices.length} active invoices</small></div>
    <div class="accounting-summary-card success"><span>Total Received</span><strong>${accountMoney(received)}</strong><small>${accountPayments.length} payment entries</small></div>
    <div class="accounting-summary-card"><span>Total Discount</span><strong>${accountMoney(discount)}</strong><small>Bill and settlement discounts</small></div>
    <div class="accounting-summary-card warning"><span>Outstanding / Due</span><strong>${accountMoney(outstanding)}</strong><small>${unpaidCount} pending invoice${unpaidCount === 1 ? "" : "s"}</small></div>
  `;
}

function renderInvoiceList(){
  const list = document.getElementById("invoiceList");
  if(!list) return;
  if(!accountInvoices.length){
    list.innerHTML = `<div class="account-empty-state">No invoices yet.</div>`;
    return;
  }
  list.innerHTML = `
    <div class="account-list-head">
      <div><span>Invoice</span><strong>Recent Bills</strong></div>
      <small>${accountInvoices.length} total invoice${accountInvoices.length === 1 ? "" : "s"}</small>
    </div>
    <div class="account-invoice-table-wrap">
      <table class="account-invoice-table">
        <thead><tr><th>Invoice</th><th>Client</th><th>Service</th><th>Amount</th><th>Paid</th><th>Due</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          ${accountInvoices.map(invoice => `
            <tr>
              <td><strong>${accountEscape(invoice.invoiceNumber || "-")}</strong><small>${accountEscape(invoice.invoiceDate || "")}</small></td>
              <td>${accountEscape(invoice.clientName || "-")}<small>${accountEscape(invoice.clientMobile || invoice.clientPhone || "")}</small></td>
              <td>${accountEscape(invoice.serviceType || invoice.service || "-")}<small>${accountEscape(invoice.serviceDescription || "")}</small></td>
              <td>${accountMoney(invoice.finalAmount ?? invoice.amount)}</td>
              <td>${accountMoney(invoice.paidAmount)}</td>
              <td><strong>${accountMoney(invoice.outstandingAmount ?? invoice.balance)}</strong><small>${accountInvoiceDueLabel(invoice)}</small></td>
              <td>${accountStatusPill(invoice.status)}</td>
              <td>
                <div class="account-row-actions">
                  <button type="button" onclick="printInvoice('${invoice.id}')">Print</button>
                  ${["Paid","Settled / Discount Closed","Cancelled"].includes(invoice.status) ? "" : `<button type="button" onclick="selectInvoiceForPayment('${invoice.id}')">Receive</button>`}
                  ${invoice.status === "Cancelled" ? "" : `<button type="button" class="danger" onclick="cancelInvoice('${invoice.id}')">Cancel</button>`}
                </div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function updatePaymentInvoiceSummary(){
  const invoice = accountInvoices.find(inv => inv.id === document.getElementById("paymentInvoiceSelect")?.value);
  const box = document.getElementById("paymentInvoiceSummary");
  if(!box) return;
  if(!invoice){
    box.textContent = "Select invoice.";
    return;
  }
  const finalAmount = Number(invoice.finalAmount ?? invoice.amount ?? 0);
  const paid = Number(invoice.paidAmount || 0);
  const outstanding = Number(invoice.outstandingAmount ?? invoice.balance ?? finalAmount);
  box.innerHTML = `
    <div class="account-payment-summary-grid">
      <div><span>Bill</span><strong>${accountMoney(finalAmount)}</strong></div>
      <div><span>Paid</span><strong>${accountMoney(paid)}</strong></div>
      <div><span>Outstanding</span><strong>${accountMoney(outstanding)}</strong></div>
    </div>
  `;
  const input = document.getElementById("paymentReceiveAmount");
  if(input && !input.value) input.value = outstanding;
}

function renderSimpleTable(headers, rows){
  return `<div class="audit-table-wrap account-table-wrap"><table class="audit-table account-data-table"><thead><tr>${headers.map(h=>`<th>${accountEscape(h)}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.map(row=>`<tr>${row.map(cell=>`<td>${typeof cell === "string" && cell.includes("account-status-pill") ? cell : accountEscape(cell ?? "-")}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${headers.length}">No records</td></tr>`}</tbody></table></div>`;
}

async function addAccountLedger(row){
  await db.collection("account_ledgers").add({ ...row, createdAt:firebase.firestore.FieldValue.serverTimestamp() });
}

async function enqueueTally(entityType, entityId, operation, payload){
  await db.collection("tally_sync_queue").add({ entityType, entityId, operation, payload, syncStatus:"pending", errorMessage:"", createdAt:firebase.firestore.FieldValue.serverTimestamp(), syncedAt:null });
}

async function cancelInvoice(invoiceId){
  if(!requirePermission("accounts:write")) return;
  const reason = prompt("Cancel reason");
  if(!reason) return;
  const invoice = accountInvoices.find(inv => inv.id === invoiceId);
  await db.collection("invoices").doc(invoiceId).set({ status:"Cancelled", cancelledAt:firebase.firestore.FieldValue.serverTimestamp(), cancelledBy:window.currentAdminUser?.email || "", cancelReason:reason, updatedAt:firebase.firestore.FieldValue.serverTimestamp() }, { merge:true });
  await enqueueTally("invoice", invoiceId, "cancel", { reason });
  await logAuditEvent("invoice.cancelled", { clientId:invoice?.clientId || "", clientName:invoice?.clientName || "", targetType:"invoice", targetPath:`invoices/${invoiceId}`, metadata:{ reason } });
  loadAccountsModule(true);
}

function renderOutstandingReport(){
  const box = document.getElementById("outstandingReport");
  if(!box) return;
  const rows = accountInvoices.filter(inv => Number(inv.outstandingAmount ?? inv.balance ?? 0) > 0 && inv.status !== "Cancelled");
  box.innerHTML = renderSimpleTable(["Invoice","Client","Mobile","Service","Outstanding","Status"], rows.map(inv => [inv.invoiceNumber, inv.clientName, inv.clientMobile || inv.clientPhone, inv.serviceType || inv.service, accountMoney(inv.outstandingAmount ?? inv.balance), inv.status]));
}

function renderLedgerClientSelect(){
  const select = document.getElementById("ledgerClientSelect");
  if(!select) return;
  select.innerHTML = `<option value="">All Clients</option>` + accountClients.map(client => `<option value="${client.id}">${client.fullName || client.customerName || "Client"}</option>`).join("");
}

async function renderClientLedger(){
  const box = document.getElementById("clientLedger");
  if(!box) return;
  const clientId = document.getElementById("ledgerClientSelect")?.value || "";
  const snap = await db.collection("account_ledgers").get();
  const rows = snap.docs.map(doc => doc.data()).filter(row => !clientId || row.clientId === clientId).sort((a,b)=> accountDate(a.date) - accountDate(b.date));
  box.innerHTML = renderSimpleTable(["Date","Particular","Invoice","Payment","Discount","Balance","Status"], rows.map(row => [accountDate(row.date).toLocaleDateString("en-IN"), row.particular, accountMoney(row.invoiceAmount), accountMoney(row.paymentReceived), accountMoney(row.discount), accountMoney(row.balance), row.status]));
}

function renderAccountReports(){
  const today = accountTodayInput();
  const todays = accountPayments.filter(pay => String(pay.paymentDate || "").slice(0,10) === today);
  const sumMode = mode => todays.filter(pay => pay.paymentMode === mode).reduce((s,p)=>s+Number(p.amountReceived||0),0);
  const totalReceived = todays.reduce((s,p)=>s+Number(p.amountReceived||0),0);
  const daily = document.getElementById("dailyCollectionReport");
  if(daily) daily.innerHTML = `
    <div class="accounting-summary-card"><span>Cash</span><strong>${accountMoney(sumMode("Cash"))}</strong></div>
    <div class="accounting-summary-card"><span>UPI</span><strong>${accountMoney(sumMode("UPI"))}</strong></div>
    <div class="accounting-summary-card"><span>Bank Transfer</span><strong>${accountMoney(sumMode("Bank Transfer"))}</strong></div>
    <div class="accounting-summary-card"><span>Total Today</span><strong>${accountMoney(totalReceived)}</strong></div>`;
  const monthKey = today.slice(0,7);
  const monthPayments = accountPayments.filter(pay => String(pay.paymentDate || "").slice(0,7) === monthKey);
  const monthly = document.getElementById("monthlyCollectionReport");
  if(monthly) monthly.innerHTML = `<h3>Monthly Collection Report</h3><p>Total received this month: <b>${accountMoney(monthPayments.reduce((s,p)=>s+Number(p.amountReceived||0),0))}</b></p>`;
  const payout = document.getElementById("astrologerPayoutReport");
  if(payout) payout.innerHTML = `<h3>Astrologer Payout Report</h3>${renderSimpleTable(["Astrologer","Service","Invoice","Received","Commission %","Commission","Company Share","Status"], accountInvoices.map(inv => [inv.astrologerName || "Bharat Patni", inv.serviceType || inv.service, accountMoney(inv.finalAmount ?? inv.amount), accountMoney(inv.paidAmount), "0", "0", accountMoney(inv.paidAmount), "Pending"]))}`;
  const history = document.getElementById("paymentHistoryReport");
  if(history) history.innerHTML = `<h3>Payment History</h3>${renderSimpleTable(["Date","Invoice","Amount","Mode","Transaction"], accountPayments.map(pay => [pay.paymentDate, pay.invoiceId, accountMoney(pay.amountReceived), pay.paymentMode, pay.transactionId || "-"]))}`;
}

function renderSimpleTable(headers, rows){
  return `<div class="audit-table-wrap"><table class="audit-table"><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.map(row=>`<tr>${row.map(cell=>`<td>${cell ?? "-"}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${headers.length}">No records</td></tr>`}</tbody></table></div>`;
}

function printInvoice(invoiceId){
  const invoice = accountInvoices.find(item => item.id === invoiceId) || invoiceCache.find(item => item.id === invoiceId);
  if(!invoice) return;
  const html = `<html><head><title>${invoice.invoiceNumber}</title><style>body{font-family:Arial,'Nirmala UI',sans-serif;padding:24px}.invoice{max-width:760px;margin:auto;border:2px solid #d9b36c;padding:24px;border-radius:12px}h1{color:#b36915}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ddd;padding:9px}.right{text-align:right}</style></head><body><div class="invoice"><h1>Bharat Patni Astrologer</h1><h2>Bill / Invoice</h2><p><b>Invoice:</b> ${invoice.invoiceNumber}</p><p><b>Client:</b> ${invoice.clientName}</p><table><tr><th>Service</th><th class="right">Amount</th></tr><tr><td>${invoice.serviceDescription || invoice.service}</td><td class="right">${accountMoney(invoice.billAmount ?? invoice.subtotal)}</td></tr><tr><td>Discount</td><td class="right">${accountMoney(invoice.discountAmount || 0)}</td></tr><tr><th>Final Amount</th><th class="right">${accountMoney(invoice.finalAmount ?? invoice.amount)}</th></tr><tr><th>Paid</th><th class="right">${accountMoney(invoice.paidAmount)}</th></tr><tr><th>Outstanding</th><th class="right">${accountMoney(invoice.outstandingAmount ?? invoice.balance)}</th></tr></table><p>Thank You / धन्यवाद</p></div><script>window.print();<\/script></body></html>`;
  const win = window.open("", "_blank");
  win.document.write(html);
  win.document.close();
}
