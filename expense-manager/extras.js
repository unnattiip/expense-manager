/* =====================================================
   RUPEE LEDGER - EXTRAS
   Accounts + Transfers, Clients, Employees & Salary,
   Profit & Loss. Load this AFTER app.js
   ===================================================== */
(function () {
  const ACC_TYPES = ["Cash", "Bank Account", "Savings Account",
    "Current Account", "Credit Card", "UPI / Wallet", "Other"];

  const opt = (arr, sel) => arr.map(v =>
    "<option" + (v === sel ? " selected" : "") + ">" + esc(v) + "</option>"
  ).join("");

  // ---------- make sure new lists always exist ----------
  function ensureLists() {
    S.accounts = S.accounts || [];
    S.employees = S.employees || [];
    S.clients = S.clients || [];
    S.transfers = S.transfers || [];
  }
  ensureLists();

  const _normalize = window.normalizeData;
  window.normalizeData = function (d) {
    const r = _normalize(d);
    r.clients = Array.isArray(d && d.clients) ? d.clients : [];
    r.transfers = Array.isArray(d && d.transfers) ? d.transfers : [];
    return r;
  };

  const _empty = window.emptyData;
  window.emptyData = function () {
    const r = _empty();
    r.clients = [];
    r.transfers = [];
    return r;
  };

  // ---------- styles ----------
  const css = document.createElement("style");
  css.textContent =
    ".xgrid{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));margin-bottom:12px}" +
    ".xgrid label{display:block;font-size:12px;color:var(--muted);margin-bottom:3px}" +
    ".xgrid input,.xgrid select{width:100%;box-sizing:border-box}" +
    ".xcards{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin:12px 0}" +
    ".xcards div{border:1px solid var(--line);border-radius:10px;padding:10px}" +
    ".xcards small{display:block;color:var(--muted);font-size:12px}" +
    ".xcards b{font-size:18px}" +
    ".xpos{color:var(--ok)}.xneg{color:var(--bad)}";
  document.head.appendChild(css);

  // ---------- create pages + sidebar links ----------
  const host = $("page-businesses").parentNode;

  function mkPage(id, html) {
    const s = document.createElement("section");
    s.className = "page hidden";
    s.id = "page-" + id;
    s.innerHTML = html;
    host.appendChild(s);
  }

  mkPage("accounts",
    '<div class="card"><h2 id="xaTitle">Add account</h2><div class="xgrid">' +
    '<div><label>Account name</label><input id="xaName" placeholder="e.g. HDFC Salary"></div>' +
    '<div><label>Account type</label><select id="xaType">' + opt(ACC_TYPES) + '</select></div>' +
    '<div><label>Bank name</label><input id="xaBank" placeholder="e.g. HDFC Bank"></div>' +
    '<div><label>Last 4 digits (optional)</label><input id="xaNo" maxlength="4"></div>' +
    '<div><label>Opening balance (₹)</label><input id="xaOpen" type="number" step="0.01" value="0"></div>' +
    '</div><input type="hidden" id="xaId">' +
    '<button id="xaSave">Save account</button> <button id="xaCancel" class="hidden">Cancel</button></div>' +
    '<div class="card"><h2>All accounts</h2><p id="xaTotal"></p><div id="xaList"></div></div>' +
    '<div class="card"><h2>Transfer between accounts</h2>' +
    '<p class="muted">Transfer income ya expense nahi ginta, isliye profit par asar nahi padta.</p>' +
    '<div class="xgrid">' +
    '<div><label>From account</label><select id="xtFrom"></select></div>' +
    '<div><label>To account</label><select id="xtTo"></select></div>' +
    '<div><label>Amount (₹)</label><input id="xtAmount" type="number" min="0" step="0.01"></div>' +
    '<div><label>Date</label><input id="xtDate" type="date"></div>' +
    '<div><label>Note (optional)</label><input id="xtNote" placeholder="e.g. Cash deposit"></div>' +
    '</div><button id="xtSave">Transfer money</button></div>' +
    '<div class="card"><h2>Transfer history</h2><div class="tablewrap"><table><thead><tr>' +
    '<th>Date</th><th>From</th><th>To</th><th>Note</th><th>Amount</th><th></th>' +
    '</tr></thead><tbody id="xtList"></tbody></table></div></div>');

  mkPage("clients",
    '<div class="card"><h2 id="xcTitle">Add client</h2><div class="xgrid">' +
    '<div><label>Client name</label><input id="xcName"></div>' +
    '<div><label>Company (optional)</label><input id="xcCompany"></div>' +
    '<div><label>Phone</label><input id="xcPhone"></div>' +
    '<div><label>Email</label><input id="xcEmail" type="email"></div>' +
    '<div><label>Address</label><input id="xcAddress"></div>' +
    '<div><label>Notes</label><input id="xcNotes"></div>' +
    '<div><label>Status</label><select id="xcStatus"><option>Active</option><option>Inactive</option></select></div>' +
    '</div><input type="hidden" id="xcId">' +
    '<button id="xcSave">Save client</button> <button id="xcCancel" class="hidden">Cancel</button></div>' +
    '<div class="card"><h2>All clients</h2><p id="xcSummary"></p><div id="xcList"></div></div>' +
    '<div class="card"><h2>Receive payment from client</h2>' +
    '<p class="muted">Ye Business income ban jaati hai aur client, business, project aur account se link hoti hai.</p>' +
    '<div class="xgrid">' +
    '<div><label>Client</label><select id="xpCli"></select></div>' +
    '<div><label>Amount (₹)</label><input id="xpAmount" type="number" min="0" step="0.01"></div>' +
    '<div><label>Date</label><input id="xpDate" type="date"></div>' +
    '<div><label>Business</label><select id="xpBiz"></select></div>' +
    '<div><label>Project (optional)</label><select id="xpProj"></select></div>' +
    '<div><label>Received in account</label><select id="xcAcc"></select></div>' +
    '<div><label>Note (optional)</label><input id="xpNote"></div>' +
    '</div><button id="xpPay">Save payment</button></div>' +
    '<div class="card"><h2>Link project to client</h2><div class="xgrid">' +
    '<div><label>Project</label><select id="xlProj"></select></div>' +
    '<div><label>Client</label><select id="xlCli"></select></div>' +
    '</div><button id="xlBtn">Save link</button></div>');

  mkPage("employees",
    '<div class="card"><h2 id="xeTitle">Add employee</h2><div class="xgrid">' +
    '<div><label>Name</label><input id="xeName"></div>' +
    '<div><label>Role / designation</label><input id="xeRole"></div>' +
    '<div><label>Business</label><select id="xeBiz"></select></div>' +
    '<div><label>Monthly salary (₹)</label><input id="xeSalary" type="number" min="0" step="0.01"></div>' +
    '<div><label>Joining date</label><input id="xeJoin" type="date"></div>' +
    '<div><label>Phone</label><input id="xePhone"></div>' +
    '<div><label>Status</label><select id="xeStatus"><option>Active</option><option>Inactive</option></select></div>' +
    '</div><input type="hidden" id="xeId">' +
    '<button id="xeSave">Save employee</button> <button id="xeCancel" class="hidden">Cancel</button></div>' +
    '<div class="card"><h2>Employees</h2><div id="xeList"></div></div>' +
    '<div class="card"><h2>Pay salary</h2><div class="xgrid">' +
    '<div><label>Employee</label><select id="xsEmp"></select></div>' +
    '<div><label>Salary month</label><input id="xsMonth" type="month"></div>' +
    '<div><label>Amount (₹)</label><input id="xsAmount" type="number" min="0" step="0.01"></div>' +
    '<div><label>Payment date</label><input id="xsDate" type="date"></div>' +
    '<div><label>Paid from account</label><select id="xsAcc"></select></div>' +
    '<div><label>Project (optional)</label><select id="xsProj"></select></div>' +
    '</div><button id="xsPay">Pay salary</button></div>' +
    '<div class="card"><h2>Salary history</h2><div class="tablewrap"><table><thead><tr>' +
    '<th>Date</th><th>Employee</th><th>Month</th><th>Business / Project</th><th>Account</th><th>Amount</th><th></th>' +
    '</tr></thead><tbody id="xsList"></tbody></table></div></div>');

  mkPage("pl",
    '<div class="card"><h2>Profit &amp; Loss</h2><div class="xgrid">' +
    '<div><label>Business</label><select id="plBiz"></select></div>' +
    '<div><label>Project</label><select id="plProj"></select></div>' +
    '</div><button id="plCsv">Download CSV</button>' +
    '<div id="plCards" class="xcards"></div>' +
    '<div style="height:280px"><canvas id="plChart"></canvas></div></div>' +
    '<div class="card"><h2>Month-wise</h2><div id="plMonths" class="tablewrap"></div></div>' +
    '<div class="card"><h2>Project-wise (complete project)</h2><div id="plProjects" class="tablewrap"></div></div>');

  const links = [
    ["accounts", "🏦 Accounts & Transfers"],
    ["clients", "🤝 Clients"],
    ["employees", "👥 Employees & Salary"],
    ["pl", "📈 Profit & Loss"]
  ];

  let anchor = [...document.querySelectorAll("#sidebar a")].pop();

  for (const [key, text] of links) {
    const a = document.createElement("a");
    a.textContent = text;
    a.dataset.page = key;
    a.href = "#";
    a.onclick = ev => { ev.preventDefault(); showPage(key); };
    anchor.after(a);
    anchor = a;
  }

  // ---------- account dropdowns on Expense / Income forms ----------
  function addSelect(afterId, id, label) {
    const ref = $(afterId);
    if (!ref || $(id)) return;
    const lab = document.createElement("label");
    lab.textContent = label;
    lab.htmlFor = id;
    const sel = document.createElement("select");
    sel.id = id;
    ref.after(lab, sel);
  }

  addSelect("expenseProject", "expenseAccount", "Account / Bank");
  addSelect("incomeProject", "incomeAccount", "Account / Bank");

  function accName(id) {
    const a = S.accounts.find(x => x.id === id);
    return a ? a.name + (a.bankName ? " (" + a.bankName + ")" : "") : "";
  }

  function fillAccountSelects() {
    ensureLists();

    for (const id of ["expenseAccount", "incomeAccount", "xsAcc", "xcAcc"]) {
      const sel = $(id);
      if (!sel) continue;
      const keep = sel.value;
      sel.innerHTML = '<option value="">No account</option>' +
        S.accounts.map(a =>
          '<option value="' + esc(a.id) + '">' + esc(accName(a.id)) + "</option>"
        ).join("");
      sel.value = S.accounts.some(a => a.id === keep) ? keep : "";
    }

    for (const id of ["xtFrom", "xtTo"]) {
      const sel = $(id);
      if (!sel) continue;
      const keep = sel.value;
      sel.innerHTML = '<option value="">Select account</option>' +
        S.accounts.map(a =>
          '<option value="' + esc(a.id) + '">' + esc(accName(a.id)) + "</option>"
        ).join("");
      sel.value = S.accounts.some(a => a.id === keep) ? keep : "";
    }
  }

  function setAcc(id, v) {
    fillAccountSelects();
    if ($(id)) $(id).value = S.accounts.some(a => a.id === v) ? v : "";
  }

  // ---------- wrap existing functions (edit / cancel keep account) ----------
  const _clearForm = window.clearForm;
  window.clearForm = function () { _clearForm(); setAcc("expenseAccount", ""); };

  const _startEdit = window.startEdit;
  window.startEdit = function (e) { _startEdit(e); setAcc("expenseAccount", e.accountId || ""); };

  const _clearInc = window.clearIncomeForm;
  window.clearIncomeForm = function () { _clearInc(); setAcc("incomeAccount", ""); };

  const _startInc = window.startIncomeEdit;
  window.startIncomeEdit = function (i) { _startInc(i); setAcc("incomeAccount", i.accountId || ""); };

  $("cancelBtn").onclick = window.clearForm;
  incomeCancelBtn.onclick = window.clearIncomeForm;

  // ---------- ACCOUNTS ----------
  function accBalance(a) {
    return Number(a.openingBalance || 0) +
      sumOf(S.inc.filter(i => i.accountId === a.id)) -
      sumOf(S.tx.filter(e => e.accountId === a.id)) +
      sumOf(S.transfers.filter(t => t.toAccountId === a.id)) -
      sumOf(S.transfers.filter(t => t.fromAccountId === a.id));
  }

  function resetAcc() {
    $("xaId").value = "";
    $("xaName").value = "";
    $("xaType").value = "Bank Account";
    $("xaBank").value = "";
    $("xaNo").value = "";
    $("xaOpen").value = "0";
    $("xaTitle").textContent = "Add account";
    $("xaSave").textContent = "Save account";
    $("xaCancel").classList.add("hidden");
  }

  function renderAccounts() {
    ensureLists();

    const box = $("xaList");
    box.innerHTML = "";

    const total = S.accounts.reduce((t, a) => t + accBalance(a), 0);
    $("xaTotal").innerHTML = S.accounts.length
      ? "Total balance: <b>" + rupee(total) + "</b>" : "";

    if (!S.accounts.length) {
      box.innerHTML = "<p class='muted'>No accounts yet. Add your first account.</p>";
    }

    for (const a of S.accounts) {
      const bal = accBalance(a);
      const div = document.createElement("div");
      div.className = "item";
      div.innerHTML =
        "<span><b>" + esc(a.name) + "</b> <span class='muted'>(" + esc(a.accountType) + ")</span>" +
        "<span class='sub'>" + (a.bankName ? "🏦 " + esc(a.bankName) : "") +
        (a.accountNo ? " | ****" + esc(a.accountNo) : "") +
        " | Opening " + rupee(a.openingBalance) + "</span></span>" +
        "<span><b class='" + (bal < 0 ? "xneg" : "xpos") + "'>" + rupee(bal) + "</b> </span>";

      const edit = document.createElement("button");
      edit.textContent = "Edit";
      edit.className = "edit";
      edit.onclick = () => {
        $("xaId").value = a.id;
        $("xaName").value = a.name;
        $("xaType").value = a.accountType;
        $("xaBank").value = a.bankName || "";
        $("xaNo").value = a.accountNo || "";
        $("xaOpen").value = a.openingBalance || 0;
        $("xaTitle").textContent = "Edit account";
        $("xaSave").textContent = "Save changes";
        $("xaCancel").classList.remove("hidden");
        window.scrollTo({ top: 0, behavior: "smooth" });
      };

      const del = document.createElement("button");
      del.textContent = "Delete";
      del.className = "del";
      del.onclick = async () => {
        const n = S.tx.filter(x => x.accountId === a.id).length +
                  S.inc.filter(x => x.accountId === a.id).length +
                  S.transfers.filter(x =>
                    x.fromAccountId === a.id || x.toAccountId === a.id).length;
        if (n) {
          alert("\"" + a.name + "\" is used in " + n +
            " transaction(s)/transfer(s). Unlink or delete them first.");
          return;
        }
        if (!confirm("Delete account \"" + a.name + "\"?")) return;
        const ok = await commit(() => {
          S.accounts = S.accounts.filter(x => x.id !== a.id);
        }, "Account could not be deleted.");
        if (ok) renderPage();
      };

      div.lastChild.append(edit, " ", del);
      box.appendChild(div);
    }

    fillAccountSelects();
    if (!$("xtDate").value) $("xtDate").value = todayStr();
    renderTransfers();
  }

  $("xaCancel").onclick = resetAcc;

  $("xaSave").onclick = async function () {
    const name = $("xaName").value.trim();
    const editing = $("xaId").value;

    if (!name) { alert("Please enter an account name."); return; }

    if (S.accounts.some(a => a.id !== editing &&
        a.name.toLowerCase() === name.toLowerCase())) {
      alert("An account with this name already exists.");
      return;
    }

    $("xaSave").disabled = true;

    const ok = await commit(() => {
      const data = {
        name,
        accountType: $("xaType").value,
        bankName: $("xaBank").value.trim(),
        accountNo: $("xaNo").value.trim(),
        openingBalance: Number($("xaOpen").value) || 0
      };
      if (editing) {
        const a = S.accounts.find(x => x.id === editing);
        if (!a) throw new Error("Account not found.");
        Object.assign(a, data);
      } else {
        S.accounts.push({ id: newId(), ...data });
      }
    }, "Account could not be saved.");

    $("xaSave").disabled = false;
    if (ok) { resetAcc(); renderPage(); }
  };

  // ---------- TRANSFERS ----------
  function renderTransfers() {
    const body = $("xtList");
    body.innerHTML = "";

    const list = S.transfers.slice().sort((a, b) =>
      b.date.localeCompare(a.date));

    if (!list.length) {
      body.innerHTML = "<tr><td colspan='6' class='muted'>No transfers yet.</td></tr>";
      return;
    }

    for (const t of list) {
      const tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + showDate(t.date) + "</td>" +
        "<td>" + esc(accName(t.fromAccountId) || "-") + "</td>" +
        "<td>" + esc(accName(t.toAccountId) || "-") + "</td>" +
        "<td>" + esc(t.note || "") + "</td>" +
        "<td><b>" + rupee(t.amount) + "</b></td><td></td>";

      const del = document.createElement("button");
      del.textContent = "Delete";
      del.className = "del";
      del.onclick = async () => {
        if (!confirm("Delete this transfer? Dono accounts ka balance wapas badlega.")) return;
        const ok = await commit(() => {
          S.transfers = S.transfers.filter(x => x.id !== t.id);
        }, "Transfer could not be deleted.");
        if (ok) renderPage();
      };

      tr.lastChild.appendChild(del);
      body.appendChild(tr);
    }
  }

  $("xtSave").onclick = async function () {
    const from = $("xtFrom").value;
    const to = $("xtTo").value;
    const amount = Number($("xtAmount").value);
    const date = $("xtDate").value;
    const note = $("xtNote").value.trim();

    if (!from || !to) { alert("Please select both accounts."); return; }
    if (from === to) { alert("From aur To account alag hone chahiye."); return; }
    if (!(amount > 0) || !date) {
      alert("Please enter an amount greater than 0 and a date.");
      return;
    }

    const fromAcc = S.accounts.find(a => a.id === from);
    if (fromAcc && accBalance(fromAcc) < amount &&
        !confirm(fromAcc.name + " ka balance " + rupee(accBalance(fromAcc)) +
          " hai, transfer " + rupee(amount) + " ka hai. Phir bhi transfer karein?")) {
      return;
    }

    $("xtSave").disabled = true;

    const ok = await commit(() => {
      S.transfers.push({
        id: newId(),
        fromAccountId: from,
        toAccountId: to,
        amount: Math.round(amount * 100) / 100,
        date,
        note
      });
    }, "Transfer could not be saved.");

    $("xtSave").disabled = false;

    if (ok) {
      $("xtAmount").value = "";
      $("xtNote").value = "";
      $("xtDate").value = todayStr();
      renderPage();
    }
  };

  // ---------- CLIENTS ----------
  function resetCli() {
    $("xcId").value = "";
    $("xcName").value = "";
    $("xcCompany").value = "";
    $("xcPhone").value = "";
    $("xcEmail").value = "";
    $("xcAddress").value = "";
    $("xcNotes").value = "";
    $("xcStatus").value = "Active";
    $("xcTitle").textContent = "Add client";
    $("xcSave").textContent = "Save client";
    $("xcCancel").classList.add("hidden");
  }

  function clientIncome(c) {
    return S.inc.filter(i => {
      if (i.clientId === c.id) return true;
      const p = i.projectId ? S.projects.find(x => x.id === i.projectId) : null;
      return !!(p && p.clientId === c.id);
    });
  }

  function renderClients() {
    ensureLists();
    fillAccountSelects();

    const box = $("xcList");
    box.innerHTML = "";

    const grand = S.clients.reduce((t, c) => t + sumOf(clientIncome(c)), 0);
    $("xcSummary").innerHTML = S.clients.length
      ? S.clients.length + " clients | Total received: <b>" + rupee(grand) + "</b>" : "";

    if (!S.clients.length) {
      box.innerHTML = "<p class='muted'>No clients yet. Add your first client.</p>";
    }

    for (const c of S.clients) {
      const inc = clientIncome(c);
      const projs = S.projects.filter(p => p.clientId === c.id);

      const div = document.createElement("div");
      div.className = "item";
      div.innerHTML =
        "<span><b>" + esc(c.name) + "</b> <span class='muted'>(" +
        esc(c.company || "-") + " | " + esc(c.status) + ")</span>" +
        "<span class='sub'>" + (c.phone ? "📞 " + esc(c.phone) : "") +
        (c.email ? " | ✉ " + esc(c.email) : "") +
        (c.address ? " | 📍 " + esc(c.address) : "") + "</span>" +
        (c.notes ? "<span class='sub'>" + esc(c.notes) + "</span>" : "") +
        "<span class='sub'>Projects: " +
        (projs.length ? projs.map(p => esc(p.name)).join(", ") : "none") +
        " | Payments: " + inc.length +
        " | Total received " + rupee(sumOf(inc)) + "</span></span><span></span>";

      const edit = document.createElement("button");
      edit.textContent = "Edit";
      edit.className = "edit";
      edit.onclick = () => {
        $("xcId").value = c.id;
        $("xcName").value = c.name;
        $("xcCompany").value = c.company || "";
        $("xcPhone").value = c.phone || "";
        $("xcEmail").value = c.email || "";
        $("xcAddress").value = c.address || "";
        $("xcNotes").value = c.notes || "";
        $("xcStatus").value = c.status || "Active";
        $("xcTitle").textContent = "Edit client";
        $("xcSave").textContent = "Save changes";
        $("xcCancel").classList.remove("hidden");
        window.scrollTo({ top: 0, behavior: "smooth" });
      };

      const del = document.createElement("button");
      del.textContent = "Delete";
      del.className = "del";
      del.onclick = async () => {
        if (projs.length || inc.length) {
          alert("\"" + c.name + "\" linked hai:\n\n• " + projs.length +
            " project(s)\n• " + inc.length +
            " payment(s)\n\nDelete ki jagah status Inactive kar do.");
          return;
        }
        if (!confirm("Delete client \"" + c.name + "\"?")) return;
        const ok = await commit(() => {
          S.clients = S.clients.filter(x => x.id !== c.id);
        }, "Client could not be deleted.");
        if (ok) renderPage();
      };

      div.lastChild.append(edit, " ", del);
      box.appendChild(div);
    }

    // payment form dropdowns
    const keepCli = $("xpCli").value;
    const activeCli = S.clients.filter(c => c.status !== "Inactive");
    $("xpCli").innerHTML = '<option value="">Select client</option>' +
      activeCli.map(c =>
        '<option value="' + esc(c.id) + '">' + esc(c.name) + "</option>").join("");
    $("xpCli").value = activeCli.some(c => c.id === keepCli) ? keepCli : "";

    fillBusinessSelect("xpBiz");
    fillProjectSelect("xpProj", $("xpBiz").value);

    if (!$("xpDate").value) $("xpDate").value = todayStr();

    // link-project dropdowns
    const keepP = $("xlProj").value;
    $("xlProj").innerHTML = '<option value="">Select project</option>' +
      S.projects.map(p =>
        '<option value="' + esc(p.id) + '">' + esc(p.name) +
        (bizName(p.businessId) ? " (" + esc(bizName(p.businessId)) + ")" : "") +
        "</option>").join("");
    $("xlProj").value = S.projects.some(p => p.id === keepP) ? keepP : "";

    const keepC = $("xlCli").value;
    $("xlCli").innerHTML = '<option value="">No client (unlink)</option>' +
      S.clients.map(c =>
        '<option value="' + esc(c.id) + '">' + esc(c.name) + "</option>").join("");
    $("xlCli").value = S.clients.some(c => c.id === keepC) ? keepC : "";
  }

  $("xcCancel").onclick = resetCli;
  $("xpBiz").onchange = () => fillProjectSelect("xpProj", $("xpBiz").value, "");

  $("xlProj").onchange = () => {
    const p = S.projects.find(x => x.id === $("xlProj").value);
    $("xlCli").value = p && S.clients.some(c => c.id === p.clientId) ? p.clientId : "";
  };

  $("xcSave").onclick = async function () {
    const name = $("xcName").value.trim();
    const editing = $("xcId").value;

    if (!name) { alert("Please enter the client name."); return; }

    if (S.clients.some(c => c.id !== editing &&
        c.name.toLowerCase() === name.toLowerCase())) {
      alert("A client with this name already exists.");
      return;
    }

    $("xcSave").disabled = true;

    const ok = await commit(() => {
      const data = {
        name,
        company: $("xcCompany").value.trim(),
        phone: $("xcPhone").value.trim(),
        email: $("xcEmail").value.trim(),
        address: $("xcAddress").value.trim(),
        notes: $("xcNotes").value.trim(),
        status: $("xcStatus").value
      };
      if (editing) {
        const c = S.clients.find(x => x.id === editing);
        if (!c) throw new Error("Client not found.");
        Object.assign(c, data);
        for (const p of S.projects) {
          if (p.clientId === editing) p.clientName = name;
        }
      } else {
        S.clients.push({ id: newId(), ...data });
      }
    }, "Client could not be saved.");

    $("xcSave").disabled = false;
    if (ok) { resetCli(); renderPage(); }
  };

  $("xpPay").onclick = async function () {
    const client = S.clients.find(c => c.id === $("xpCli").value);
    const amount = Number($("xpAmount").value);
    const date = $("xpDate").value;
    const businessId = $("xpBiz").value || null;
    const projectId = businessId ? ($("xpProj").value || null) : null;

    if (!client) { alert("Please select a client."); return; }
    if (!(amount > 0) || !date) {
      alert("Please enter an amount greater than 0 and a date.");
      return;
    }

    $("xpPay").disabled = true;

    const ok = await commit(() => {
      S.inc.push({
        id: newId(),
        source: "Business",
        amount: Math.round(amount * 100) / 100,
        date,
        note: $("xpNote").value.trim() || ("Payment from " + client.name),
        businessId,
        projectId,
        accountId: $("xcAcc").value || null,
        clientId: client.id
      });
    }, "Payment could not be saved.");

    $("xpPay").disabled = false;

    if (ok) {
      $("xpAmount").value = "";
      $("xpNote").value = "";
      alert("Payment recorded ✓");
      renderPage();
    }
  };

  $("xlBtn").onclick = async function () {
    const projectId = $("xlProj").value;
    const clientId = $("xlCli").value;

    if (!projectId) { alert("Please select a project."); return; }

    const client = S.clients.find(c => c.id === clientId);

    const ok = await commit(() => {
      const p = S.projects.find(x => x.id === projectId);
      if (!p) throw new Error("Project not found.");
      p.clientId = client ? client.id : null;
      if (client) p.clientName = client.name;
    }, "Project link could not be saved.");

    if (ok) { alert("Saved ✓"); renderPage(); }
  };

  // ---------- EMPLOYEES & SALARY ----------
  function resetEmp() {
    $("xeId").value = "";
    $("xeName").value = "";
    $("xeRole").value = "";
    $("xeSalary").value = "";
    $("xeJoin").value = "";
    $("xePhone").value = "";
    $("xeStatus").value = "Active";
    fillBusinessSelect("xeBiz", "");
    $("xeTitle").textContent = "Add employee";
    $("xeSave").textContent = "Save employee";
    $("xeCancel").classList.add("hidden");
  }

  const salaryTx = empId => S.tx.filter(x => x.employeeId === empId);

  function onSalaryEmpChange() {
    const emp = S.employees.find(e => e.id === $("xsEmp").value);
    $("xsAmount").value = emp ? emp.monthlySalary || "" : "";
    fillProjectSelect("xsProj", emp ? emp.businessId : "", "");
  }

  function renderEmployees() {
    fillBusinessSelect("xeBiz");
    fillAccountSelects();

    if (!$("xsMonth").value) $("xsMonth").value = monthKey(new Date());
    if (!$("xsDate").value) $("xsDate").value = todayStr();

    const box = $("xeList");
    box.innerHTML = "";
    const thisMonth = monthKey(new Date());

    if (!S.employees.length) {
      box.innerHTML = "<p class='muted'>No employees yet.</p>";
    }

    for (const e of S.employees) {
      const paid = salaryTx(e.id);
      const totalPaid = sumOf(paid);
      const monthPaid = sumOf(paid.filter(x => x.date.slice(0, 7) === thisMonth));
      const pending = Math.max(0, Number(e.monthlySalary || 0) - monthPaid);

      const div = document.createElement("div");
      div.className = "item";
      div.innerHTML =
        "<span><b>" + esc(e.name) + "</b> <span class='muted'>(" + esc(e.role || "-") +
        " | " + esc(e.status) + ")</span>" +
        "<span class='sub'>🏢 " + esc(bizName(e.businessId) || "-") +
        (e.phone ? " | 📞 " + esc(e.phone) : "") +
        (e.joinDate ? " | Joined " + showDate(e.joinDate) : "") + "</span>" +
        "<span class='sub'>Salary " + rupee(e.monthlySalary) + "/month | Paid this month " +
        rupee(monthPaid) + " | Pending " + rupee(pending) +
        " | Total paid " + rupee(totalPaid) + "</span></span><span></span>";

      const edit = document.createElement("button");
      edit.textContent = "Edit";
      edit.className = "edit";
      edit.onclick = () => {
        $("xeId").value = e.id;
        $("xeName").value = e.name;
        $("xeRole").value = e.role || "";
        fillBusinessSelect("xeBiz", e.businessId || "");
        $("xeSalary").value = e.monthlySalary || "";
        $("xeJoin").value = e.joinDate || "";
        $("xePhone").value = e.phone || "";
        $("xeStatus").value = e.status || "Active";
        $("xeTitle").textContent = "Edit employee";
        $("xeSave").textContent = "Save changes";
        $("xeCancel").classList.remove("hidden");
        window.scrollTo({ top: 0, behavior: "smooth" });
      };

      const del = document.createElement("button");
      del.textContent = "Delete";
      del.className = "del";
      del.onclick = async () => {
        if (paid.length) {
          alert("\"" + e.name + "\" has " + paid.length +
            " salary payment(s). Set status to Inactive instead of deleting.");
          return;
        }
        if (!confirm("Delete employee \"" + e.name + "\"?")) return;
        const ok = await commit(() => {
          S.employees = S.employees.filter(x => x.id !== e.id);
        }, "Employee could not be deleted.");
        if (ok) renderPage();
      };

      div.lastChild.append(edit, " ", del);
      box.appendChild(div);
    }

    const keepEmp = $("xsEmp").value;
    const active = S.employees.filter(e => e.status !== "Inactive");
    $("xsEmp").innerHTML = active.map(e =>
      '<option value="' + esc(e.id) + '">' + esc(e.name) + "</option>"
    ).join("");
    $("xsEmp").value = active.some(e => e.id === keepEmp)
      ? keepEmp : (active[0] ? active[0].id : "");
    if (!keepEmp || $("xsEmp").value !== keepEmp) onSalaryEmpChange();

    const hist = S.tx.filter(x => x.employeeId)
      .sort((a, b) => b.date.localeCompare(a.date));

    $("xsList").innerHTML = "";

    for (const x of hist) {
      const emp = S.employees.find(e => e.id === x.employeeId);
      const tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + showDate(x.date) + "</td><td>" + esc(emp ? emp.name : "-") + "</td><td>" +
        esc((x.notes || "").replace("Salary for ", "")) + "</td><td>" +
        esc(bizName(x.businessId) || "-") + (x.projectId ? " › " + esc(projName(x.projectId)) : "") +
        "</td><td>" + esc(accName(x.accountId) || "-") + "</td><td><b>" +
        rupee(x.amount) + "</b></td><td></td>";

      const del = document.createElement("button");
      del.textContent = "Delete";
      del.className = "del";
      del.onclick = async () => {
        if (!confirm("Delete this salary payment?")) return;
        const ok = await commit(() => {
          S.tx = S.tx.filter(t => t.id !== x.id);
        }, "Salary payment could not be deleted.");
        if (ok) renderPage();
      };
      tr.lastChild.appendChild(del);
      $("xsList").appendChild(tr);
    }
  }

  $("xsEmp").onchange = onSalaryEmpChange;
  $("xeCancel").onclick = resetEmp;

  $("xeSave").onclick = async function () {
    const name = $("xeName").value.trim();
    const editing = $("xeId").value;
    const salary = Number($("xeSalary").value) || 0;

    if (!name) { alert("Please enter the employee name."); return; }
    if (salary < 0) { alert("Salary cannot be negative."); return; }

    $("xeSave").disabled = true;

    const ok = await commit(() => {
      const data = {
        name,
        role: $("xeRole").value.trim(),
        businessId: $("xeBiz").value || null,
        monthlySalary: salary,
        joinDate: $("xeJoin").value || "",
        phone: $("xePhone").value.trim(),
        status: $("xeStatus").value
      };
      if (editing) {
        const e = S.employees.find(x => x.id === editing);
        if (!e) throw new Error("Employee not found.");
        Object.assign(e, data);
      } else {
        S.employees.push({ id: newId(), ...data });
      }
    }, "Employee could not be saved.");

    $("xeSave").disabled = false;
    if (ok) { resetEmp(); renderPage(); }
  };

  $("xsPay").onclick = async function () {
    const emp = S.employees.find(e => e.id === $("xsEmp").value);
    const month = $("xsMonth").value;
    const amount = Number($("xsAmount").value);
    const date = $("xsDate").value;

    if (!emp) { alert("Please add and select an employee first."); return; }
    if (!month || !date || !(amount > 0)) {
      alert("Please enter month, date and an amount greater than 0.");
      return;
    }

    const already = S.tx.some(x =>
      x.employeeId === emp.id && x.notes === "Salary for " + month);

    if (already && !confirm(
      emp.name + "'s salary for " + monthName(month) +
      " is already recorded. Pay again?")) return;

    $("xsPay").disabled = true;

    const ok = await commit(() => {
      if (!S.cats.Business.includes("Employee Salaries")) {
        S.cats.Business.push("Employee Salaries");
      }
      S.tx.push({
        id: newId(),
        title: "Salary - " + emp.name + " (" + monthName(month) + ")",
        amount: Math.round(amount * 100) / 100,
        date,
        type: "Business",
        category: "Employee Salaries",
        payment: "Bank Transfer",
        notes: "Salary for " + month,
        receipt: "",
        businessId: emp.businessId || null,
        projectId: emp.businessId ? ($("xsProj").value || null) : null,
        accountId: $("xsAcc").value || null,
        employeeId: emp.id
      });
    }, "Salary could not be saved.");

    $("xsPay").disabled = false;
    if (ok) { alert("Salary recorded ✓"); renderPage(); }
  };

  // ---------- PROFIT & LOSS ----------
  function plFilter() {
    const b = $("plBiz").value;
    const p = $("plProj").value;

    const ex = S.tx.filter(e =>
      (b === "all" ? (e.type === "Business" || e.businessId) : e.businessId === b) &&
      (!p || e.projectId === p));

    const inc = S.inc.filter(i =>
      (b === "all" ? (i.source === "Business" || i.businessId) : i.businessId === b) &&
      (!p || i.projectId === p));

    return { ex, inc };
  }

  const cls = n => n < 0 ? "xneg" : "xpos";

  function table(heads, rows) {
    if (!rows.length) return "<p class='muted'>No data yet.</p>";
    return "<table><thead><tr>" + heads.map(h => "<th>" + h + "</th>").join("") +
      "</tr></thead><tbody>" + rows.map(r =>
        "<tr>" + r.map(c => "<td>" + c + "</td>").join("") + "</tr>").join("") +
      "</tbody></table>";
  }

  let plRows = [];

  function renderPL() {
    const bs = $("plBiz");
    const keepB = bs.value || "all";

    bs.innerHTML = '<option value="all">All businesses</option>' +
      S.businesses.map(b =>
        '<option value="' + esc(b.id) + '">' + esc(b.name) + "</option>").join("");
    bs.value = S.businesses.some(b => b.id === keepB) ? keepB : "all";

    const ps = $("plProj");
    const keepP = ps.value;
    const projList = bs.value === "all"
      ? S.projects : S.projects.filter(p => p.businessId === bs.value);

    ps.innerHTML = '<option value="">All projects</option>' +
      projList.map(p =>
        '<option value="' + esc(p.id) + '">' + esc(p.name) + "</option>").join("");
    ps.value = projList.some(p => p.id === keepP) ? keepP : "";

    const f = plFilter();
    const TI = sumOf(f.inc);
    const TE = sumOf(f.ex);
    const TS = sumOf(f.ex.filter(e => e.employeeId));
    const TP = TI - TE;
    const margin = TI > 0 ? (TP / TI * 100).toFixed(1) + "%" : "-";

    $("plCards").innerHTML =
      "<div><small>Total income</small><b>" + rupee(TI) + "</b></div>" +
      "<div><small>Total expenses</small><b>" + rupee(TE) + "</b></div>" +
      "<div><small>Salaries paid</small><b>" + rupee(TS) + "</b></div>" +
      "<div><small>" + (TP >= 0 ? "Net profit" : "Net loss") + "</small><b class='" +
      cls(TP) + "'>" + rupee(TP) + "</b></div>" +
      "<div><small>Profit margin</small><b>" + margin + "</b></div>";

    const months = [...new Set([...f.ex, ...f.inc].map(x => x.date.slice(0, 7)))].sort();

    plRows = months.map(m => {
      const i = sumOf(f.inc.filter(x => x.date.slice(0, 7) === m));
      const e = f.ex.filter(x => x.date.slice(0, 7) === m);
      const s = sumOf(e.filter(x => x.employeeId));
      return { m, i, e: sumOf(e), s, p: i - sumOf(e) };
    });

    $("plMonths").innerHTML = table(
      ["Month", "Income", "Expenses", "Salaries", "Profit / Loss", "Margin"],
      plRows.map(r => [
        monthName(r.m), rupee(r.i), rupee(r.e), rupee(r.s),
        "<b class='" + cls(r.p) + "'>" + rupee(r.p) + "</b>",
        r.i > 0 ? (r.p / r.i * 100).toFixed(1) + "%" : "-"
      ]).reverse());

    const pj = ps.value ? projList.filter(p => p.id === ps.value) : projList;

    $("plProjects").innerHTML = table(
      ["Project", "Business", "Client", "Status", "Income", "Expenses", "Profit / Loss", "Budget", "Budget used"],
      pj.map(p => {
        const i = sumOf(S.inc.filter(x => x.projectId === p.id));
        const e = sumOf(S.tx.filter(x => x.projectId === p.id));
        const used = p.budget > 0 ? (e / p.budget * 100).toFixed(0) + "%" : "-";
        return [esc(p.name), esc(bizName(p.businessId)), esc(p.clientName || "-"),
          esc(p.status), rupee(i), rupee(e),
          "<b class='" + cls(i - e) + "'>" + rupee(i - e) + "</b>",
          rupee(p.budget), used];
      }));

    drawChart("plChart", {
      type: "bar",
      data: {
        labels: plRows.map(r => monthName(r.m)),
        datasets: [
          { label: "Income", data: plRows.map(r => r.i), backgroundColor: "#0d9488" },
          { label: "Expenses", data: plRows.map(r => r.e), backgroundColor: "#ef4444" },
          { label: "Profit", data: plRows.map(r => r.p), backgroundColor: "#4f46e5" }
        ]
      }
    });
  }

  $("plBiz").onchange = () => { $("plProj").value = ""; renderPL(); };
  $("plProj").onchange = renderPL;

  $("plCsv").onclick = function () {
    let csv = "\ufeffMonth,Income,Expenses,Salaries,Profit\n";
    for (const r of plRows) {
      csv += [monthName(r.m), r.i, r.e, r.s, r.p].join(",") + "\n";
    }
    downloadFile("profit-loss.csv", csv, "text/csv");
  };

  // ---------- RESTORE (handles accounts, employees, clients, transfers) ----------
  $("restoreFile").onchange = async function () {
    const file = this.files[0];
    if (!file) return;

    let data;

    try {
      data = JSON.parse(await file.text());

      if (!Array.isArray(data.tx) || !Array.isArray(data.inc)) {
        throw new Error("Invalid backup format.");
      }
    } catch (error) {
      alert("This is not a valid backup file.");
      this.value = "";
      return;
    }

    if (!confirm(
      "Replace your current cloud data with this backup?\n\n" +
      "Your current expenses, income, businesses, projects, accounts, " +
      "clients, transfers, employees, categories and budgets will be replaced."
    )) {
      this.value = "";
      return;
    }

    const restored = normalizeData(data);

    const bizMap = {}, projMap = {}, accMap = {}, empMap = {}, cliMap = {};

    restored.businesses = restored.businesses
      .filter(b => b && b.name)
      .map(b => {
        const id = newId();
        bizMap[b.id] = id;
        return { ...b, id };
      });

    restored.clients = restored.clients
      .filter(c => c && c.name)
      .map(c => {
        const id = newId();
        cliMap[c.id] = id;
        return { ...c, id };
      });

    const beforeProjects = restored.projects.length;

    restored.projects = restored.projects
      .filter(p => p && p.name && bizMap[p.businessId])
      .map(p => {
        const id = newId();
        projMap[p.id] = id;
        return {
          ...p, id,
          businessId: bizMap[p.businessId],
          clientId: cliMap[p.clientId] || null
        };
      });

    restored.accounts = restored.accounts
      .filter(a => a && a.name)
      .map(a => {
        const id = newId();
        accMap[a.id] = id;
        return { ...a, id };
      });

    restored.employees = restored.employees
      .filter(e => e && e.name)
      .map(e => {
        const id = newId();
        empMap[e.id] = id;
        return { ...e, id, businessId: bizMap[e.businessId] || null };
      });

    restored.transfers = restored.transfers
      .filter(t => t && accMap[t.fromAccountId] && accMap[t.toAccountId] &&
        accMap[t.fromAccountId] !== accMap[t.toAccountId])
      .map(t => ({
        ...t,
        id: newId(),
        fromAccountId: accMap[t.fromAccountId],
        toAccountId: accMap[t.toAccountId]
      }));

    const relink = x => {
      const businessId = bizMap[x.businessId] || null;
      const projectId = businessId ? (projMap[x.projectId] || null) : null;
      return {
        ...x,
        id: newId(),
        businessId,
        projectId,
        accountId: accMap[x.accountId] || null,
        employeeId: empMap[x.employeeId] || null,
        clientId: cliMap[x.clientId] || null
      };
    };

    restored.tx = restored.tx.map(relink);
    restored.inc = restored.inc.map(relink);

    const ok = await commit(() => {
      S = restored;
    }, "Restore failed. Your previous data has been kept.");

    if (ok) {
      editId = null;
      incomeEditId = null;
      clearForm();
      clearIncomeForm();
      resetBusinessForm();
      resetProjectForm();

      let msg = "Backup restored and saved to your account.";

      if (restored.projects.length < beforeProjects) {
        msg += "\n\n" + (beforeProjects - restored.projects.length) +
          " project(s) were skipped because their business was missing.";
      }

      alert(msg);
    }

    renderPage();
    this.value = "";
  };

  // ---------- hook into page rendering ----------
  const _renderPage = window.renderPage;

  window.renderPage = function () {
    if (page === "accounts") renderAccounts();
    else if (page === "clients") renderClients();
    else if (page === "employees") renderEmployees();
    else if (page === "pl") renderPL();
    else _renderPage();

    fillAccountSelects();
  };

  resetAcc();
  resetCli();
  resetEmp();
  fillAccountSelects();
})();