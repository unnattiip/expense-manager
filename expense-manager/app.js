/* =====================================================
   RUPEE LEDGER - CLOUD CONNECTED EXPENSE MANAGER
   Data is saved to Supabase for the signed-in user.
   ===================================================== */

// ---------- 1. HELPERS ----------
const $ = id => document.getElementById(id);

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  }[c]));
}

function rupee(n) {
  return "₹" + Number(n || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });
}

function showDate(d) {
  return String(d || "").split("-").reverse().join("-");
}

function monthKey(dt) {
  return dt.getFullYear() + "-" +
    String(dt.getMonth() + 1).padStart(2, "0");
}

function todayStr() {
  const n = new Date();
  return monthKey(n) + "-" + String(n.getDate()).padStart(2, "0");
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function monthName(k) {
  return MONTHS[Number(k.slice(5, 7)) - 1] + " " + k.slice(0, 4);
}

function prevMonth(k) {
  let y = Number(k.slice(0, 4));
  let m = Number(k.slice(5, 7)) - 1;
  if (m === 0) { m = 12; y--; }
  return y + "-" + String(m).padStart(2, "0");
}

function nextMonth(k) {
  let y = Number(k.slice(0, 4));
  let m = Number(k.slice(5, 7)) + 1;
  if (m === 13) { m = 1; y++; }
  return y + "-" + String(m).padStart(2, "0");
}

function sumOf(list) {
  return list.reduce((t, x) => t + Number(x.amount || 0), 0);
}

function groupBy(list, keyFn) {
  const result = {};
  for (const x of list) {
    const k = keyFn(x);
    result[k] = (result[k] || 0) + Number(x.amount || 0);
  }
  return result;
}

function sortedEntries(o) {
  return Object.entries(o).sort((a, b) => b[1] - a[1]);
}

function percentChange(now, before) {
  return before > 0 ? ((now - before) / before) * 100 : null;
}

function changeHtml(p) {
  if (p === null) return "-";
  return '<span class="' + (p >= 0 ? "up" : "down") + '">' +
    (p >= 0 ? "▲ " : "▼ ") + Math.abs(p).toFixed(1) + "%</span>";
}

function downloadFile(name, content, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function newId() {
  return crypto.randomUUID();
}

// ---------- 2. DATA ----------
const DEFAULT_CATS = {
  Personal: [
    "Food & Dining", "Shopping", "Groceries", "Transportation",
    "Fuel", "Medical", "Education", "Entertainment",
    "Bills & Utilities", "Travel", "Personal Care", "Other"
  ],
  Business: [
    "Office Expenses", "Marketing & Advertising",
    "Employee Salaries", "Travel & Transportation",
    "Software & Subscriptions", "Client Meetings",
    "Equipment", "Rent", "Business Purchases", "Miscellaneous"
  ]
};

function emptyData() {
  return {
    tx: [],
    inc: [],
    cats: JSON.parse(JSON.stringify(DEFAULT_CATS)),
    bud: { overall: 0, Personal: 0, Business: 0, cat: {} },
    accounts: [],
    employees: [],
    businesses: [],
    projects: []
  };
}

let S = emptyData();
let saveQueue = Promise.resolve();

function normalizeData(data) {
  data = data || {};

  const result = {
    tx: (Array.isArray(data.tx) ? data.tx : [])
      .filter(e => e && e.date)
      .map(e => ({
        ...e,
        businessId: e.businessId || null,
        projectId: e.projectId || null,
        accountId: e.accountId || null,
        employeeId: e.employeeId || null
      })),
    inc: (Array.isArray(data.inc) ? data.inc : [])
      .filter(i => i && i.date)
      .map(i => ({
        ...i,
        businessId: i.businessId || null,
        projectId: i.projectId || null,
        accountId: i.accountId || null
      })),
    cats: data.cats || JSON.parse(JSON.stringify(DEFAULT_CATS)),
    bud: Object.assign(
      { overall: 0, Personal: 0, Business: 0, cat: {} },
      data.bud || {}
    ),
    businesses: Array.isArray(data.businesses) ? data.businesses : [],
    projects: Array.isArray(data.projects) ? data.projects : [],
    accounts: Array.isArray(data.accounts) ? data.accounts : [],
    employees: Array.isArray(data.employees) ? data.employees : []
  };

  result.cats.Personal = Array.isArray(result.cats.Personal)
    ? result.cats.Personal : [...DEFAULT_CATS.Personal];
  result.cats.Business = Array.isArray(result.cats.Business)
    ? result.cats.Business : [...DEFAULT_CATS.Business];
  result.bud.cat = result.bud.cat || {};

  return result;
}

// Saves are queued so two saves never overlap.
function save() {
  const snapshot = JSON.parse(JSON.stringify(S));

  const operation = saveQueue.then(async () => {
    if (!window.RupeeCloud) {
      throw new Error("Cloud connection is not ready.");
    }
    await window.RupeeCloud.save(snapshot);
    return true;
  });

  saveQueue = operation.catch(() => {});
  return operation;
}

// Apply a change, save it, and ROLL BACK if the cloud save fails.
async function commit(change, errorText) {
  const backup = JSON.parse(JSON.stringify(S));

  try {
    change();
    await save();
    return true;
  } catch (error) {
    console.error("Cloud save failed:", error);
    S = backup;
    alert(
      (errorText || "Your changes could not be saved.") +
      "\n\n" + (error.message || error) +
      "\n\nNothing was changed."
    );
    return false;
  }
}

let scope = "all";
let page = "dashboard";
let editId = null;
let incomeEditId = null;
let calMonth = monthKey(new Date());
let calSel = todayStr();

const expScoped = () =>
  S.tx.filter(e => scope === "all" || e.type === scope);

const incScoped = () =>
  S.inc.filter(i => scope === "all" || i.source === scope);

const inMonth = (list, k) =>
  list.filter(x => x.date && x.date.slice(0, 7) === k);

// ---------- 3. CHARTS ----------
const charts = {};

const COLORS = [
  "#4f46e5", "#0d9488", "#f59e0b", "#ef4444",
  "#8b5cf6", "#06b6d4", "#84cc16", "#ec4899",
  "#64748b", "#f97316", "#14b8a6", "#a855f7"
];

function drawChart(id, config) {
  if (typeof Chart === "undefined") return;

  const canvas = $(id);
  if (!canvas) return;

  if (charts[id]) charts[id].destroy();

  config.options = Object.assign(
    { maintainAspectRatio: false },
    config.options || {}
  );

  charts[id] = new Chart(canvas, config);
}

function pieConfig(entries) {
  return {
    type: "doughnut",
    data: {
      labels: entries.map(e => e[0]),
      datasets: [{
        data: entries.map(e => e[1]),
        backgroundColor: COLORS
      }]
    }
  };
}

// ---------- 4. BUDGETS ----------
function budgetLines() {
  const mt = inMonth(S.tx, monthKey(new Date()));

  const lines = [
    { label: "Overall", spent: sumOf(mt), limit: S.bud.overall },
    {
      label: "Personal",
      spent: sumOf(mt.filter(e => e.type === "Personal")),
      limit: S.bud.Personal
    },
    {
      label: "Business",
      spent: sumOf(mt.filter(e => e.type === "Business")),
      limit: S.bud.Business
    }
  ];

  for (const key in S.bud.cat) {
    const i = key.indexOf("|");
    const type = key.slice(0, i);
    const category = key.slice(i + 1);

    lines.push({
      label: type + " - " + category,
      spent: sumOf(mt.filter(e =>
        e.type === type && e.category === category
      )),
      limit: S.bud.cat[key]
    });
  }

  return lines.filter(b => Number(b.limit) > 0);
}

function alertsHtml() {
  let html = "";

  for (const b of budgetLines()) {
    const p = (b.spent / b.limit) * 100;

    if (p >= 100) {
      html += '<div class="alert red">⚠ ' +
        esc(b.label) + " budget exceeded: " +
        rupee(b.spent) + " of " + rupee(b.limit) + "</div>";
    } else if (p >= 80) {
      html += '<div class="alert">⚠ ' +
        esc(b.label) + " budget is at " +
        p.toFixed(0) + "% (" + rupee(b.spent) +
        " of " + rupee(b.limit) + ")</div>";
    }
  }

  return html;
}

// ---------- 5. DASHBOARD ----------
function renderDashboard() {
  const m = monthKey(new Date());
  const pm = prevMonth(m);
  const ex = expScoped();

  const monthTotal = sumOf(inMonth(ex, m));
  const lastTotal = sumOf(inMonth(ex, pm));
  const income = sumOf(inMonth(incScoped(), m));
  const allMonth = inMonth(S.tx, m);

  $("dashAlerts").innerHTML = alertsHtml();
  $("todayTotal").textContent =
    rupee(sumOf(ex.filter(e => e.date === todayStr())));
  $("monthTotal").textContent = rupee(monthTotal);
  $("personalTotal").textContent =
    rupee(sumOf(allMonth.filter(e => e.type === "Personal")));
  $("businessTotal").textContent =
    rupee(sumOf(allMonth.filter(e => e.type === "Business")));
  $("incomeMonth").textContent = rupee(income);
  $("balance").textContent = rupee(income - monthTotal);
  $("balance").style.color =
    income - monthTotal < 0 ? "var(--bad)" : "var(--ok)";
  $("change").innerHTML =
    changeHtml(percentChange(monthTotal, lastTotal));

  drawChart("dashPie",
    pieConfig(sortedEntries(groupBy(
      inMonth(ex, m), e => e.category
    )))
  );

  drawChart("dashBar", {
    type: "bar",
    data: {
      labels: [monthName(pm), monthName(m)],
      datasets: [{
        label: "Spending (₹)",
        data: [lastTotal, monthTotal],
        backgroundColor: ["#94a3b8", "#4f46e5"]
      }]
    },
    options: { plugins: { legend: { display: false } } }
  });
}

// ---------- 6. BUSINESS / PROJECT DROPDOWN HELPERS ----------
function fillBusinessSelect(id, selected) {
  const sel = $(id);
  if (!sel) return;

  const keep = selected !== undefined ? selected : sel.value;
  const emptyLabel = id === "projectBusiness"
    ? "Select business" : "No business selected";

  sel.innerHTML = '<option value="">' + emptyLabel + "</option>" +
    S.businesses.map(b =>
      '<option value="' + esc(b.id) + '">' + esc(b.name) + "</option>"
    ).join("");

  sel.value = S.businesses.some(b => b.id === keep) ? keep : "";
}

function fillProjectSelect(id, businessId, selected) {
  const sel = $(id);
  if (!sel) return;

  const keep = selected !== undefined ? selected : sel.value;
  const list = businessId
    ? S.projects.filter(p => p.businessId === businessId)
    : [];

  sel.innerHTML = '<option value="">No project selected</option>' +
    list.map(p =>
      '<option value="' + esc(p.id) + '">' + esc(p.name) + "</option>"
    ).join("");

  sel.value = list.some(p => p.id === keep) ? keep : "";
}

// prefix = "expense" or "income". Refreshes lists, keeps selection.
function syncLinks(prefix, enabled) {
  const b = $(prefix + "Business");
  const p = $(prefix + "Project");

  fillBusinessSelect(b.id);
  if (!enabled) b.value = "";
  fillProjectSelect(p.id, b.value);

  b.disabled = !enabled;
  p.disabled = !enabled;
}

// Sets exact values (used when editing).
function setLinks(prefix, enabled, businessId, projectId) {
  const b = $(prefix + "Business");
  const p = $(prefix + "Project");

  fillBusinessSelect(b.id, enabled ? (businessId || "") : "");
  fillProjectSelect(p.id, b.value, enabled ? (projectId || "") : "");

  b.disabled = !enabled;
  p.disabled = !enabled;
}

function linkLabel(x) {
  const b = S.businesses.find(v => v.id === x.businessId);
  const p = S.projects.find(v => v.id === x.projectId);

  if (!b && !p) return "";

  return "<span class='sub'>🏢 " + esc(b ? b.name : "-") +
    (p ? " › " + esc(p.name) : "") + "</span>";
}

function bizName(id) {
  const b = S.businesses.find(v => v.id === id);
  return b ? b.name : "";
}

function projName(id) {
  const p = S.projects.find(v => v.id === id);
  return p ? p.name : "";
}

// ---------- 7. ADD / EDIT EXPENSE ----------
function fillCats(selected) {
  if (!$("type") || !$("category")) return;

  $("category").innerHTML = "";

  for (const c of S.cats[$("type").value] || []) {
    const option = document.createElement("option");
    option.value = c;
    option.textContent = c;
    $("category").appendChild(option);
  }

  if (selected) $("category").value = selected;
}

function clearForm() {
  $("title").value = "";
  $("amount").value = "";
  $("notes").value = "";
  $("receipt").value = "";
  $("date").value = todayStr();

  editId = null;

  $("formTitle").textContent = "Add Expense";
  $("addBtn").textContent = "Save expense";
  $("cancelBtn").classList.add("hidden");

  fillCats();
  setLinks("expense", $("type").value === "Business", "", "");
}

function startEdit(e) {
  showPage("add");

  editId = e.id;

  $("title").value = e.title;
  $("amount").value = e.amount;
  $("date").value = e.date;
  $("type").value = e.type;

  fillCats(e.category);

  $("payment").value = e.payment || "Cash";
  $("notes").value = e.notes || "";

  setLinks("expense", e.type === "Business", e.businessId, e.projectId);

  $("formTitle").textContent = "Edit Expense";
  $("addBtn").textContent = "Save changes";
  $("cancelBtn").classList.remove("hidden");
}

$("type").onchange = () => {
  fillCats();
  syncLinks("expense", $("type").value === "Business");
};

$("expenseBusiness").onchange = () =>
  fillProjectSelect("expenseProject", $("expenseBusiness").value, "");

$("cancelBtn").onclick = clearForm;

$("addBtn").onclick = async function () {
  const title = $("title").value.trim();
  const amount = Number($("amount").value);
  const date = $("date").value;

  if (!title || !(amount > 0) || !date) {
    alert("Please enter a title, an amount greater than 0 and a date.");
    return;
  }

  const isBusiness = $("type").value === "Business";
  const file = $("receipt").files[0];

  const data = {
    title,
    amount: Math.round(amount * 100) / 100,
    date,
    type: $("type").value,
    category: $("category").value,
    payment: $("payment").value,
    notes: $("notes").value,
    businessId: isBusiness ? ($("expenseBusiness").value || null) : null,
    projectId: isBusiness ? ($("expenseProject").value || null) : null,
    accountId: $("expenseAccount") ? ($("expenseAccount").value || null) : null
  };

  if (!data.businessId) data.projectId = null;

  if (editId && !S.tx.find(x => x.id === editId)) {
    alert("This expense no longer exists.");
    clearForm();
    return;
  }

  $("addBtn").disabled = true;

  const ok = await commit(() => {
    if (editId) {
      const old = S.tx.find(x => x.id === editId);
      data.receipt = file ? file.name : (old.receipt || "");
      Object.assign(old, data);
    } else {
      data.id = newId();
      data.receipt = file ? file.name : "";
      S.tx.push(data);
    }
  }, "Expense could not be saved.");

  $("addBtn").disabled = false;

  if (!ok) return;

  clearForm();
  $("addMsg").textContent = "Saved ✓";
  setTimeout(() => { $("addMsg").textContent = ""; }, 2500);

  const warnings = budgetLines()
    .filter(b => b.spent / b.limit >= 0.8)
    .map(b => b.label + " budget is at " +
      Math.round(b.spent / b.limit * 100) + "%");

  if (warnings.length) {
    alert("Budget warning:\n" + warnings.join("\n"));
  }
};

// ---------- 8. TRANSACTIONS ----------
function fillFilterCategories() {
  const keep = $("fCategory").value;

  const all = [...new Set([
    ...S.cats.Personal,
    ...S.cats.Business,
    ...S.tx.map(e => e.category)
  ])];

  $("fCategory").innerHTML = "<option value=''>All categories</option>";

  for (const c of all) {
    const option = document.createElement("option");
    option.value = c;
    option.textContent = c;
    $("fCategory").appendChild(option);
  }

  $("fCategory").value = all.includes(keep) ? keep : "";
}

function getFiltered() {
  const q = $("fSearch").value.toLowerCase();

  const list = S.tx.filter(e => {
    if (q && !String(e.title).toLowerCase().includes(q)) return false;
    if ($("fDate").value && e.date !== $("fDate").value) return false;
    if ($("fMonth").value &&
        e.date.slice(0, 7) !== $("fMonth").value) return false;
    if ($("fYear").value &&
        e.date.slice(0, 4) !== String($("fYear").value)) return false;
    if ($("fType").value && e.type !== $("fType").value) return false;
    if ($("fCategory").value &&
        e.category !== $("fCategory").value) return false;
    if ($("fPayment").value &&
        e.payment !== $("fPayment").value) return false;

    return true;
  });

  const sort = $("fSort").value;

  list.sort((a, b) =>
    sort === "high" ? b.amount - a.amount :
    sort === "low" ? a.amount - b.amount :
    sort === "old" ? a.date.localeCompare(b.date) :
    b.date.localeCompare(a.date)
  );

  return list;
}

function renderTransactions() {
  const list = getFiltered();

  $("filterTotal").textContent =
    list.length + " transactions | Total " + rupee(sumOf(list));

  $("tbody").innerHTML = "";

  for (const e of list) {
    const tr = document.createElement("tr");

    tr.innerHTML =
      "<td>" + showDate(e.date) + "</td>" +
      "<td title='" + esc(e.notes || "") + "'>" +
      esc(e.title) + (e.receipt ? " 📎" : "") + linkLabel(e) + "</td>" +
      "<td><span class='tag " + esc(e.type) + "'>" +
      esc(e.type) + "</span></td>" +
      "<td>" + esc(e.category) + "</td>" +
      "<td>" + esc(e.payment) + "</td>" +
      "<td><b>" + rupee(e.amount) + "</b></td><td></td>";

    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.className = "edit";
    edit.onclick = () => startEdit(e);

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.className = "del";

    del.onclick = async () => {
      if (!confirm("Delete this expense?")) return;

      await commit(() => {
        S.tx = S.tx.filter(x => x.id !== e.id);
      }, "Expense could not be deleted.");

      if (editId === e.id) clearForm();
      renderPage();
    };

    tr.lastChild.append(edit, " ", del);
    $("tbody").appendChild(tr);
  }
}

for (const id of [
  "fSearch", "fDate", "fMonth", "fYear",
  "fType", "fCategory", "fPayment", "fSort"
]) {
  $(id).oninput = renderTransactions;
}

$("clearFilters").onclick = function () {
  for (const id of [
    "fSearch", "fDate", "fMonth", "fYear",
    "fType", "fCategory", "fPayment"
  ]) {
    $(id).value = "";
  }

  $("fSort").value = "new";
  renderTransactions();
};

// ---------- 9. MONTHLY ANALYSIS ----------
function renderAnalysis() {
  const ex = expScoped();
  const byMonth = groupBy(ex, e => e.date.slice(0, 7));
  const keys = Object.keys(byMonth).sort();

  $("analysisEmpty").classList.toggle("hidden", keys.length > 0);
  $("analysisBody").classList.toggle("hidden", keys.length === 0);

  if (!keys.length) {
    for (const id of ["aPie", "aBar", "aLine"]) {
      if (charts[id]) { charts[id].destroy(); delete charts[id]; }
    }
    return;
  }

  const sel = $("aMonth");
  const old = sel.value;

  sel.innerHTML = "";

  for (const k of keys) {
    const option = document.createElement("option");
    option.value = k;
    option.textContent = monthName(k);
    sel.appendChild(option);
  }

  sel.value = keys.includes(old) ? old : keys[keys.length - 1];

  const m = sel.value;
  const high = keys.reduce((a, b) => byMonth[b] > byMonth[a] ? b : a);
  const low = keys.reduce((a, b) => byMonth[b] < byMonth[a] ? b : a);
  const cats = sortedEntries(groupBy(inMonth(ex, m), e => e.category));
  const prev = byMonth[prevMonth(m)] || 0;

  $("aTotal").textContent = rupee(byMonth[m]);
  $("aChange").innerHTML = changeHtml(percentChange(byMonth[m], prev));
  $("aHigh").textContent =
    monthName(high) + " (" + rupee(byMonth[high]) + ")";
  $("aLow").textContent =
    monthName(low) + " (" + rupee(byMonth[low]) + ")";
  $("aTopCat").textContent = cats.length
    ? cats[0][0] + " (" + rupee(cats[0][1]) + ")"
    : "-";

  $("aTop5").innerHTML = cats.slice(0, 5).map(c =>
    "<div class='item'><span>" + esc(c[0]) +
    "</span><b>" + rupee(c[1]) +
    "</b></div><div class='progress'><div style='width:" +
    (byMonth[m] > 0 ? (c[1] / byMonth[m] * 100) : 0) +
    "%'></div></div>"
  ).join("");

  drawChart("aPie", pieConfig(cats));

  const labels = keys.map(monthName);

  const perType = type => keys.map(k =>
    sumOf(S.tx.filter(e =>
      e.type === type && e.date.slice(0, 7) === k
    ))
  );

  drawChart("aBar", {
    type: "bar",
    data: {
      labels,
      datasets: [
        { label: "Personal", data: perType("Personal"), backgroundColor: "#4f46e5" },
        { label: "Business", data: perType("Business"), backgroundColor: "#0d9488" }
      ]
    }
  });

  drawChart("aLine", {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: "Total spending (₹)",
        data: keys.map(k => byMonth[k]),
        borderColor: "#4f46e5",
        tension: 0.3
      }]
    }
  });
}

$("aMonth").onchange = renderAnalysis;

// ---------- 10. SMART INSIGHTS ----------
function buildInsights() {
  const out = [];
  const m = monthKey(new Date());
  const pm = prevMonth(m);

  const cur = inMonth(S.tx, m);
  const prv = inMonth(S.tx, pm);

  if (cur.length) {
    const c = sortedEntries(groupBy(cur, e => e.category))[0];

    out.push(
      "You spent the most on " + c[0] +
      " this month (" + rupee(c[1]) + ", " +
      (c[1] / sumOf(cur) * 100).toFixed(0) +
      "% of your spending)."
    );
  }

  if (cur.length && prv.length) {
    const p = percentChange(sumOf(cur), sumOf(prv));

    if (p !== null) {
      out.push(
        "Your total spending is " +
        (p >= 0 ? "up " : "down ") +
        Math.abs(p).toFixed(1) +
        "% compared to last month (" +
        rupee(sumOf(prv)) + " to " + rupee(sumOf(cur)) + ")."
      );
    }

    for (const t of ["Personal", "Business"]) {
      const a = sumOf(cur.filter(e => e.type === t));
      const b = sumOf(prv.filter(e => e.type === t));

      if (b > 0) {
        out.push(
          "Your " + t.toLowerCase() + " expenses " +
          (a >= b ? "increased" : "decreased") +
          " by " + Math.abs(percentChange(a, b)).toFixed(0) +
          "% compared to last month."
        );
      }
    }

    const cc = groupBy(cur, e => e.category);
    const pc = groupBy(prv, e => e.category);

    const diffs = Object.keys(cc)
      .filter(k => pc[k])
      .map(k => [k, cc[k] - pc[k]])
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));

    if (diffs.length && diffs[0][1] !== 0) {
      const d = diffs[0];

      out.push(
        "You spent " + rupee(Math.abs(d[1])) +
        (d[1] > 0 ? " more" : " less") +
        " on " + d[0] + " than last month." +
        (d[1] > 0
          ? " Reviewing this category is a good place to save."
          : "")
      );
    }
  }

  const byMonth = groupBy(S.tx, e => e.date.slice(0, 7));
  const keys = Object.keys(byMonth);

  if (keys.length >= 2) {
    const high = keys.reduce((a, b) =>
      byMonth[b] > byMonth[a] ? b : a
    );

    out.push(
      "Your highest spending month was " +
      monthName(high) + " (" + rupee(byMonth[high]) + ")."
    );
  }

  const P = sumOf(S.tx.filter(e => e.type === "Personal"));
  const B = sumOf(S.tx.filter(e => e.type === "Business"));

  if (P > 0 && B > 0) {
    out.push(
      "Your " + (P > B ? "personal" : "business") +
      " expenses (" + rupee(Math.max(P, B)) +
      ") are higher than your " +
      (P > B ? "business" : "personal") +
      " expenses (" + rupee(Math.min(P, B)) + ")."
    );
  }

  const income = sumOf(inMonth(S.inc, m));
  const spent = sumOf(cur);

  if (income > 0 && cur.length) {
    out.push(
      spent > income
        ? "You have spent " + rupee(spent - income) +
          " more than you earned this month."
        : "You have saved " + rupee(income - spent) +
          " (" + ((income - spent) / income * 100).toFixed(0) +
          "% of your income) so far this month."
    );
  }

  for (const b of budgetLines()) {
    const p = b.spent / b.limit * 100;

    if (p >= 80) {
      out.push(
        "Your " + b.label + " budget is " +
        (p >= 100 ? "exceeded" : "at " + p.toFixed(0) + "%") + "."
      );
    }
  }

  return out;
}

function renderInsights() {
  const list = buildInsights();

  $("insightList").innerHTML = "";

  for (const t of list) {
    const li = document.createElement("li");
    li.textContent = "💡 " + t;
    $("insightList").appendChild(li);
  }

  $("insightNote").textContent = list.length
    ? "Based on " + S.tx.length + " recorded transactions."
    : "Not enough data yet. Insights appear after you add expenses.";
}

// ---------- 11. INCOME & SAVINGS ----------
const incomeCancelBtn = document.createElement("button");
incomeCancelBtn.type = "button";
incomeCancelBtn.textContent = "Cancel edit";
incomeCancelBtn.className = "hidden";
$("addIncomeBtn").after(incomeCancelBtn);

function clearIncomeForm() {
  incomeEditId = null;

  $("incomeAmount").value = "";
  $("incomeNote").value = "";
  $("incomeDate").value = todayStr();
  $("addIncomeBtn").textContent = "Add income";
  incomeCancelBtn.classList.add("hidden");

  setLinks("income", $("incomeSource").value === "Business", "", "");
}

function startIncomeEdit(i) {
  incomeEditId = i.id;

  $("incomeSource").value = i.source;
  $("incomeAmount").value = i.amount;
  $("incomeDate").value = i.date;
  $("incomeNote").value = i.note || "";

  setLinks("income", i.source === "Business", i.businessId, i.projectId);

  $("addIncomeBtn").textContent = "Save changes";
  incomeCancelBtn.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

incomeCancelBtn.onclick = clearIncomeForm;

$("incomeSource").onchange = () =>
  syncLinks("income", $("incomeSource").value === "Business");

$("incomeBusiness").onchange = () =>
  fillProjectSelect("incomeProject", $("incomeBusiness").value, "");

function renderIncome() {
  const m = monthKey(new Date());
  const mi = inMonth(S.inc, m);
  const spent = sumOf(inMonth(S.tx, m));
  const total = sumOf(mi);

  syncLinks("income", $("incomeSource").value === "Business");

  $("incP").textContent =
    rupee(sumOf(mi.filter(i => i.source === "Personal")));
  $("incB").textContent =
    rupee(sumOf(mi.filter(i => i.source === "Business")));
  $("incO").textContent =
    rupee(sumOf(mi.filter(i => i.source === "Other")));
  $("incT").textContent = rupee(total);
  $("incE").textContent = rupee(spent);
  $("incBal").textContent = rupee(total - spent);
  $("incBal").style.color =
    total - spent < 0 ? "var(--bad)" : "var(--ok)";
  $("incSave").textContent = rupee(Math.max(0, total - spent));

  $("incomeBody").innerHTML = "";

  const list = incScoped().slice().sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  for (const i of list) {
    const tr = document.createElement("tr");

    tr.innerHTML =
      "<td>" + showDate(i.date) + "</td>" +
      "<td>" + esc(i.source) + "</td>" +
      "<td>" + esc(i.note || "") + linkLabel(i) + "</td>" +
      "<td><b>" + rupee(i.amount) + "</b></td><td></td>";

    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.className = "edit";
    edit.onclick = () => startIncomeEdit(i);

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.className = "del";

    del.onclick = async () => {
      if (!confirm("Delete this income entry?")) return;

      await commit(() => {
        S.inc = S.inc.filter(x => x.id !== i.id);
      }, "Income could not be deleted.");

      if (incomeEditId === i.id) clearIncomeForm();
      renderPage();
    };

    tr.lastChild.append(edit, " ", del);
    $("incomeBody").appendChild(tr);
  }
}

$("addIncomeBtn").onclick = async function () {
  const amount = Number($("incomeAmount").value);
  const date = $("incomeDate").value;

  if (!(amount > 0) || !date) {
    alert("Please enter an amount greater than 0 and a date.");
    return;
  }

  const isBusiness = $("incomeSource").value === "Business";

  const data = {
    source: $("incomeSource").value,
    amount: Math.round(amount * 100) / 100,
    date,
    note: $("incomeNote").value,
    businessId: isBusiness ? ($("incomeBusiness").value || null) : null,
    projectId: isBusiness ? ($("incomeProject").value || null) : null,
    accountId: $("incomeAccount") ? ($("incomeAccount").value || null) : null
  };

  if (!data.businessId) data.projectId = null;

  if (incomeEditId && !S.inc.find(x => x.id === incomeEditId)) {
    alert("This income entry no longer exists.");
    clearIncomeForm();
    return;
  }

  $("addIncomeBtn").disabled = true;

  const ok = await commit(() => {
    if (incomeEditId) {
      Object.assign(S.inc.find(x => x.id === incomeEditId), data);
    } else {
      S.inc.push({ id: newId(), ...data });
    }
  }, "Income could not be saved.");

  $("addIncomeBtn").disabled = false;

  if (ok) {
    clearIncomeForm();
    renderPage();
  }
};

// ---------- 12. BUDGETS ----------
function renderBudgetStatus() {
  $("budAlerts").innerHTML = alertsHtml();

  const lines = budgetLines();

  $("budStatus").innerHTML = lines.length
    ? lines.map(b => {
        const p = b.spent / b.limit * 100;
        const cls = p >= 100 ? "over" : p >= 80 ? "warn" : "";

        return "<div>" + esc(b.label) + ": " +
          rupee(b.spent) + " of " + rupee(b.limit) +
          " used (" + p.toFixed(0) + "%), remaining " +
          rupee(Math.max(0, b.limit - b.spent)) +
          "<div class='progress'><div class='" + cls +
          "' style='width:" + Math.min(100, p) +
          "%'></div></div></div>";
      }).join("")
    : "<p class='muted'>No budgets set yet.</p>";
}

function renderBudgets() {
  $("bOverall").value = S.bud.overall || "";
  $("bPersonal").value = S.bud.Personal || "";
  $("bBusiness").value = S.bud.Business || "";

  $("catBudBody").innerHTML = "";

  for (const t of ["Personal", "Business"]) {
    for (const c of S.cats[t]) {
      const key = t + "|" + c;
      const tr = document.createElement("tr");

      tr.innerHTML =
        "<td><span class='tag " + t + "'>" + t + "</span></td>" +
        "<td>" + esc(c) + "</td>" +
        "<td><input type='number' min='0' style='width:110px' placeholder='No limit'></td>";

      const input = tr.querySelector("input");
      input.value = S.bud.cat[key] || "";

      input.onchange = async () => {
        const v = Number(input.value) || 0;

        const ok = await commit(() => {
          if (v > 0) S.bud.cat[key] = v;
          else delete S.bud.cat[key];
        }, "Budget could not be saved.");

        if (ok) renderBudgetStatus();
        else renderBudgets();
      };

      $("catBudBody").appendChild(tr);
    }
  }

  renderBudgetStatus();
}

$("saveBudgetBtn").onclick = async function () {
  $("saveBudgetBtn").disabled = true;

  const ok = await commit(() => {
    S.bud.overall = Number($("bOverall").value) || 0;
    S.bud.Personal = Number($("bPersonal").value) || 0;
    S.bud.Business = Number($("bBusiness").value) || 0;
  }, "Budgets could not be saved.");

  $("saveBudgetBtn").disabled = false;

  if (ok) {
    renderBudgetStatus();
    alert("Budgets saved successfully!");
  } else {
    renderBudgets();
  }
};

// ---------- 13. CALENDAR ----------
function renderCalendar() {
  const y = Number(calMonth.slice(0, 4));
  const mo = Number(calMonth.slice(5, 7));
  const firstDay = new Date(y, mo - 1, 1).getDay();
  const days = new Date(y, mo, 0).getDate();

  const totals = groupBy(S.tx, e => e.date);

  $("calTitle").textContent = monthName(calMonth);

  const grid = $("calGrid");
  grid.innerHTML = "";

  for (const d of ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]) {
    grid.innerHTML += "<div class='head'>" + d + "</div>";
  }

  for (let i = 0; i < firstDay; i++) {
    grid.innerHTML += "<div class='head'></div>";
  }

  for (let d = 1; d <= days; d++) {
    const key = calMonth + "-" + String(d).padStart(2, "0");
    const cell = document.createElement("div");

    cell.innerHTML =
      d + (totals[key] ? "<br><b>" + rupee(totals[key]) + "</b>" : "");

    if (key === calSel) cell.className = "sel";

    cell.onclick = () => {
      calSel = key;
      renderCalendar();
    };

    grid.appendChild(cell);
  }

  const list = S.tx.filter(e => e.date === calSel);

  $("calDayTitle").textContent =
    showDate(calSel) + " - " + rupee(sumOf(list));

  $("calDayList").innerHTML = list.map(e =>
    "<div class='item'><span>" + esc(e.title) +
    " · " + esc(e.category) + " · <span class='tag " +
    esc(e.type) + "'>" + esc(e.type) + "</span>" + linkLabel(e) +
    "</span><b>" + rupee(e.amount) + "</b></div>"
  ).join("") || "<p class='muted'>No expenses on this date.</p>";
}

$("calPrev").onclick = () => {
  calMonth = prevMonth(calMonth);
  renderCalendar();
};

$("calNext").onclick = () => {
  calMonth = nextMonth(calMonth);
  renderCalendar();
};

// ---------- 14. CATEGORIES ----------
function renderCategories() {
  for (const t of ["Personal", "Business"]) {
    const box = $("catList" + t);
    box.innerHTML = "";

    S.cats[t].forEach((c, i) => {
      const div = document.createElement("div");
      div.className = "item";
      div.innerHTML = "<span>" + esc(c) + "</span><span></span>";

      const edit = document.createElement("button");
      edit.textContent = "Rename";
      edit.className = "edit";
      edit.onclick = () => renameCat(t, i);

      const del = document.createElement("button");
      del.textContent = "Delete";
      del.className = "del";
      del.onclick = () => deleteCat(t, i);

      div.lastChild.append(edit, " ", del);
      box.appendChild(div);
    });
  }
}

async function addCat(t) {
  const v = $("newCat" + t).value.trim();

  if (!v || S.cats[t].includes(v)) {
    alert("Enter a new, unique category name.");
    return;
  }

  const ok = await commit(() => {
    S.cats[t].push(v);
  }, "Category could not be saved.");

  if (ok) {
    $("newCat" + t).value = "";
    renderCategories();
    fillCats();
  }
}

async function renameCat(t, i) {
  const old = S.cats[t][i];
  const v = (prompt("Rename category", old) || "").trim();

  if (!v || v === old || S.cats[t].includes(v)) return;

  const ok = await commit(() => {
    S.cats[t][i] = v;

    for (const e of S.tx) {
      if (e.type === t && e.category === old) e.category = v;
    }

    if (S.bud.cat[t + "|" + old]) {
      S.bud.cat[t + "|" + v] = S.bud.cat[t + "|" + old];
      delete S.bud.cat[t + "|" + old];
    }
  }, "Category could not be renamed.");

  if (ok) {
    renderCategories();
    fillCats();
    renderPage();
  }
}

async function deleteCat(t, i) {
  const c = S.cats[t][i];

  const used = S.tx.filter(e =>
    e.type === t && e.category === c
  ).length;

  if (used && !confirm(
    used + " transactions use this category. " +
    "They keep the name, but it will leave the list. Delete anyway?"
  )) return;

  const ok = await commit(() => {
    S.cats[t].splice(i, 1);
    delete S.bud.cat[t + "|" + c];
  }, "Category could not be deleted.");

  if (ok) {
    renderCategories();
    fillCats();
    renderPage();
  }
}

$("addCatPersonal").onclick = () => addCat("Personal");
$("addCatBusiness").onclick = () => addCat("Business");

// ---------- 15. BUSINESSES ----------
function stats(match) {
  const e = sumOf(S.tx.filter(match));
  const i = sumOf(S.inc.filter(match));
  return { e, i, p: i - e };
}

function resetBusinessForm() {
  $("businessEditId").value = "";
  $("businessName").value = "";
  $("businessType").value = "Other";
  $("businessDescription").value = "";
  $("businessFormTitle").textContent = "Add business";
  $("saveBusinessBtn").textContent = "Save business";
  $("cancelBusinessBtn").classList.add("hidden");
}

function renderBusinesses() {
  const box = $("businessList");
  box.innerHTML = "";

  if (!S.businesses.length) {
    box.innerHTML =
      "<p class='muted'>No businesses yet. Add your first business.</p>";
    return;
  }

  for (const b of S.businesses) {
    const st = stats(x => x.businessId === b.id);
    const n = S.projects.filter(p => p.businessId === b.id).length;

    const div = document.createElement("div");
    div.className = "item";

    div.innerHTML =
      "<span><b>" + esc(b.name) + "</b> <span class='muted'>(" +
      esc(b.business_type) + ")</span>" +
      (b.description
        ? "<span class='sub'>" + esc(b.description) + "</span>" : "") +
      "<span class='sub'>Projects: " + n +
      " | Income " + rupee(st.i) +
      " | Expenses " + rupee(st.e) +
      " | Profit " + rupee(st.p) + "</span></span><span></span>";

    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.className = "edit";
    edit.onclick = () => {
      $("businessEditId").value = b.id;
      $("businessName").value = b.name;
      $("businessType").value = b.business_type || "Other";
      $("businessDescription").value = b.description || "";
      $("businessFormTitle").textContent = "Edit business";
      $("saveBusinessBtn").textContent = "Save changes";
      $("cancelBusinessBtn").classList.remove("hidden");
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.className = "del";
    del.onclick = () => deleteBusiness(b);

    div.lastChild.append(edit, " ", del);
    box.appendChild(div);
  }
}

async function deleteBusiness(b) {
  const pc = S.projects.filter(p => p.businessId === b.id).length;
  const tc = S.tx.filter(x => x.businessId === b.id).length;
  const ic = S.inc.filter(x => x.businessId === b.id).length;
  const ec = S.employees.filter(x => x.businessId === b.id).length;

  if (pc || tc || ic || ec) {
    alert(
      "\"" + b.name + "\" cannot be deleted because it is linked to:\n\n" +
      "• " + pc + " project(s)\n" +
      "• " + tc + " expense(s)\n" +
      "• " + ic + " income entr" + (ic === 1 ? "y" : "ies") + "\n" +
      "• " + ec + " employee(s)" +
      "\n\nRemove or unlink them first."
    );
    return;
  }

  if (!confirm("Delete business \"" + b.name + "\"?")) return;

  const ok = await commit(() => {
    S.businesses = S.businesses.filter(x => x.id !== b.id);
  }, "Business could not be deleted.");

  if (ok) {
    if ($("businessEditId").value === b.id) resetBusinessForm();
    renderPage();
  }
}

$("cancelBusinessBtn").onclick = resetBusinessForm;

$("saveBusinessBtn").onclick = async function () {
  const name = $("businessName").value.trim();
  const editing = $("businessEditId").value;

  if (!name) {
    alert("Please enter a business name.");
    return;
  }

  const duplicate = S.businesses.some(b =>
    b.id !== editing &&
    b.name.toLowerCase() === name.toLowerCase()
  );

  if (duplicate) {
    alert("A business with this name already exists.");
    return;
  }

  $("saveBusinessBtn").disabled = true;

  const ok = await commit(() => {
    const data = {
      name,
      business_type: $("businessType").value,
      description: $("businessDescription").value.trim(),
      currency: "INR"
    };

    if (editing) {
      const b = S.businesses.find(x => x.id === editing);
      if (!b) throw new Error("Business not found.");
      Object.assign(b, data);
    } else {
      S.businesses.push({ id: newId(), ...data });
    }
  }, "Business could not be saved.");

  $("saveBusinessBtn").disabled = false;

  if (ok) {
    resetBusinessForm();
    renderPage();
  }
};

// ---------- 16. PROJECTS ----------
function resetProjectForm() {
  $("projectEditId").value = "";
  $("projectName").value = "";
  $("projectClient").value = "";
  $("projectDescription").value = "";
  $("projectStart").value = "";
  $("projectEnd").value = "";
  $("projectBudget").value = "";
  $("projectStatus").value = "Active";
  $("projectFormTitle").textContent = "Add project";
  $("saveProjectBtn").textContent = "Save project";
  $("cancelProjectBtn").classList.add("hidden");
  fillBusinessSelect("projectBusiness", "");
}

function renderProjects() {
  fillBusinessSelect("projectBusiness");

  const box = $("projectList");
  box.innerHTML = "";

  if (!S.projects.length) {
    box.innerHTML = S.businesses.length
      ? "<p class='muted'>No projects yet. Add your first project.</p>"
      : "<p class='muted'>Add a business first, then create projects under it.</p>";
    return;
  }

  for (const p of S.projects) {
    const st = stats(x => x.projectId === p.id);
    const left = Number(p.budget || 0) - st.e;

    const div = document.createElement("div");
    div.className = "item";

    div.innerHTML =
      "<span><b>" + esc(p.name) + "</b> <span class='muted'>(" +
      esc(p.status) + ")</span>" +
      "<span class='sub'>🏢 " + esc(bizName(p.businessId) || "-") +
      (p.clientName ? " | Client: " + esc(p.clientName) : "") + "</span>" +
      "<span class='sub'>Budget " + rupee(p.budget) +
      " | Spent " + rupee(st.e) +
      (p.budget > 0 ? " | Left " + rupee(left) : "") +
      " | Income " + rupee(st.i) +
      " | Profit " + rupee(st.p) + "</span></span><span></span>";

    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.className = "edit";
    edit.onclick = () => {
      $("projectEditId").value = p.id;
      fillBusinessSelect("projectBusiness", p.businessId);
      $("projectName").value = p.name;
      $("projectClient").value = p.clientName || "";
      $("projectDescription").value = p.description || "";
      $("projectStart").value = p.startDate || "";
      $("projectEnd").value = p.endDate || "";
      $("projectBudget").value = p.budget || "";
      $("projectStatus").value = p.status || "Active";
      $("projectFormTitle").textContent = "Edit project";
      $("saveProjectBtn").textContent = "Save changes";
      $("cancelProjectBtn").classList.remove("hidden");
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.className = "del";
    del.onclick = () => deleteProject(p);

    div.lastChild.append(edit, " ", del);
    box.appendChild(div);
  }
}

async function deleteProject(p) {
  const tc = S.tx.filter(x => x.projectId === p.id).length;
  const ic = S.inc.filter(x => x.projectId === p.id).length;

  if (tc || ic) {
    alert(
      "\"" + p.name + "\" cannot be deleted because it is linked to:\n\n" +
      "• " + tc + " expense(s)\n" +
      "• " + ic + " income entr" + (ic === 1 ? "y" : "ies") +
      "\n\nUnlink or delete those first."
    );
    return;
  }

  if (!confirm("Delete project \"" + p.name + "\"?")) return;

  const ok = await commit(() => {
    S.projects = S.projects.filter(x => x.id !== p.id);
  }, "Project could not be deleted.");

  if (ok) {
    if ($("projectEditId").value === p.id) resetProjectForm();
    renderPage();
  }
}

$("cancelProjectBtn").onclick = resetProjectForm;

$("saveProjectBtn").onclick = async function () {
  const editing = $("projectEditId").value;
  const businessId = $("projectBusiness").value;
  const name = $("projectName").value.trim();
  const start = $("projectStart").value;
  const end = $("projectEnd").value;
  const budget = Number($("projectBudget").value) || 0;

  if (!S.businesses.length) {
    alert("Please add a business first.");
    return;
  }

  if (!businessId) {
    alert("Please select a business for this project.");
    return;
  }

  if (!name) {
    alert("Please enter a project name.");
    return;
  }

  if (start && end && end < start) {
    alert("End date cannot be before the start date.");
    return;
  }

  if (budget < 0) {
    alert("Budget cannot be negative.");
    return;
  }

  const duplicate = S.projects.some(p =>
    p.id !== editing &&
    p.businessId === businessId &&
    p.name.toLowerCase() === name.toLowerCase()
  );

  if (duplicate) {
    alert("This business already has a project with that name.");
    return;
  }

  if (editing) {
    const old = S.projects.find(p => p.id === editing);

    if (old && old.businessId !== businessId) {
      const linked =
        S.tx.some(x => x.projectId === editing) ||
        S.inc.some(x => x.projectId === editing);

      if (linked) {
        alert(
          "This project has linked expenses/income, so its business " +
          "cannot be changed."
        );
        return;
      }
    }
  }

  $("saveProjectBtn").disabled = true;

  const ok = await commit(() => {
    const data = {
      businessId,
      name,
      clientName: $("projectClient").value.trim(),
      description: $("projectDescription").value.trim(),
      startDate: start || "",
      endDate: end || "",
      budget,
      status: $("projectStatus").value
    };

    if (editing) {
      const p = S.projects.find(x => x.id === editing);
      if (!p) throw new Error("Project not found.");
      Object.assign(p, data);
    } else {
      S.projects.push({ id: newId(), ...data });
    }
  }, "Project could not be saved.");

  $("saveProjectBtn").disabled = false;

  if (ok) {
    resetProjectForm();
    renderPage();
  }
};

// ---------- 17. REPORTS ----------
function fillSelect(id, values, labelFn) {
  const old = $(id).value;

  $(id).innerHTML = "";

  for (const v of values) {
    const option = document.createElement("option");
    option.value = v;
    option.textContent = labelFn ? labelFn(v) : v;
    $(id).appendChild(option);
  }

  if (values.includes(old)) $(id).value = old;
}

function reportData() {
  const kind = $("rKind").value;
  let rows = S.tx.slice();
  let title = "All expenses";

  if (kind === "month") {
    rows = inMonth(rows, $("rMonth").value);
    title = "Monthly expense report" +
      ($("rMonth").value ? " - " + monthName($("rMonth").value) : "");
  } else if (kind === "year") {
    rows = rows.filter(e => e.date.slice(0, 4) === $("rYear").value);
    title = "Yearly expense report - " + $("rYear").value;
  } else if (kind === "Personal" || kind === "Business") {
    rows = rows.filter(e => e.type === kind);
    title = kind + " expense report";
  } else {
    rows = rows.filter(e => e.category === $("rCategory").value);
    title = "Category report - " + $("rCategory").value;
  }

  rows.sort((a, b) => a.date.localeCompare(b.date));

  return { rows, title };
}

function renderReports() {
  fillSelect(
    "rMonth",
    [...new Set(S.tx.map(e => e.date.slice(0, 7)))].sort(),
    monthName
  );

  fillSelect(
    "rYear",
    [...new Set(S.tx.map(e => e.date.slice(0, 4)))].sort()
  );

  fillSelect(
    "rCategory",
    [...new Set(S.tx.map(e => e.category))].sort()
  );

  const r = reportData();

  $("reportPreview").innerHTML =
    "<h3>" + esc(r.title) + "</h3>" +
    "<p>Total: <b>" + rupee(sumOf(r.rows)) +
    "</b> | Personal " +
    rupee(sumOf(r.rows.filter(e => e.type === "Personal"))) +
    " | Business " +
    rupee(sumOf(r.rows.filter(e => e.type === "Business"))) +
    "</p><div class='tablewrap'><table><thead><tr>" +
    "<th>Date</th><th>Name</th><th>Type</th><th>Category</th>" +
    "<th>Business</th><th>Project</th>" +
    "<th>Payment</th><th>Amount</th></tr></thead><tbody>" +
    r.rows.map(e =>
      "<tr><td>" + showDate(e.date) + "</td><td>" +
      esc(e.title) + "</td><td>" + esc(e.type) + "</td><td>" +
      esc(e.category) + "</td><td>" + esc(bizName(e.businessId)) +
      "</td><td>" + esc(projName(e.projectId)) + "</td><td>" +
      esc(e.payment) + "</td><td>" + rupee(e.amount) + "</td></tr>"
    ).join("") +
    "</tbody></table></div><h3 style='margin-top:14px'>By category</h3>" +
    sortedEntries(groupBy(r.rows, e => e.category)).map(c =>
      "<div class='item'><span>" + esc(c[0]) +
      "</span><b>" + rupee(c[1]) + "</b></div>"
    ).join("");
}

for (const id of ["rKind", "rMonth", "rYear", "rCategory"]) {
  $(id).onchange = renderReports;
}

$("rExcel").onclick = function () {
  const r = reportData();

  let csv = "\ufeff" + r.title +
    "\nDate,Name,Type,Category,Business,Project,Payment,Amount (INR),Notes\n";

  for (const e of r.rows) {
    csv += [
      showDate(e.date), e.title, e.type, e.category,
      bizName(e.businessId), projName(e.projectId),
      e.payment, e.amount, e.notes || ""
    ].map(v =>
      '"' + String(v).replace(/"/g, '""') + '"'
    ).join(",") + "\n";
  }

  downloadFile("expense-report.csv", csv, "text/csv");
};

$("rPdf").onclick = () => window.print();

// ---------- 18. BACKUP & RESTORE ----------
$("backupBtn").onclick = () => {
  downloadFile(
    "rupee-ledger-backup-" + todayStr() + ".json",
    JSON.stringify(S, null, 2),
    "application/json"
  );
};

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
    "employees, categories and budgets will be replaced."
  )) {
    this.value = "";
    return;
  }

  const restored = normalizeData(data);

  // Fresh IDs for everything, with links re-mapped correctly.
  const bizMap = {};
  const projMap = {};
  const accMap = {};
  const empMap = {};

  restored.businesses = restored.businesses
    .filter(b => b && b.name)
    .map(b => {
      const id = newId();
      bizMap[b.id] = id;
      return { ...b, id };
    });

  const beforeProjects = restored.projects.length;

  restored.projects = restored.projects
    .filter(p => p && p.name && bizMap[p.businessId])
    .map(p => {
      const id = newId();
      projMap[p.id] = id;
      return { ...p, id, businessId: bizMap[p.businessId] };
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

  const relink = x => {
    const businessId = bizMap[x.businessId] || null;
    const projectId = businessId ? (projMap[x.projectId] || null) : null;
    return {
      ...x,
      id: newId(),
      businessId,
      projectId,
      accountId: accMap[x.accountId] || null,
      employeeId: empMap[x.employeeId] || null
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

$("eraseBtn").onclick = async function () {
  if (!confirm(
    "Erase ALL your cloud expenses, income, businesses, projects, " +
    "accounts, employees, categories and budgets? This cannot be undone."
  )) return;

  const ok = await commit(() => {
    S = emptyData();
  }, "Could not erase your data.");

  if (ok) {
    clearForm();
    clearIncomeForm();
    resetBusinessForm();
    resetProjectForm();
    alert("Your account data has been erased.");
  }

  renderPage();
};

// ---------- 19. NAVIGATION, SCOPE, THEME ----------
const SCOPED_PAGES = ["dashboard", "analysis", "income"];

function renderPage() {
  const fns = {
    dashboard: renderDashboard,
    add: () => {
      if (!editId) fillCats();
      syncLinks("expense", $("type").value === "Business");
    },
    transactions: () => {
      fillFilterCategories();
      renderTransactions();
    },
    analysis: renderAnalysis,
    insights: renderInsights,
    income: renderIncome,
    businesses: renderBusinesses,
    projects: renderProjects,
    budgets: renderBudgets,
    calendar: renderCalendar,
    categories: renderCategories,
    reports: renderReports,
    backup: () => {}
  };

  if (fns[page]) fns[page]();
}

function showPage(name) {
  page = name;

  for (const p of document.querySelectorAll(".page")) {
    p.classList.add("hidden");
  }

  const target = $("page-" + name);
  if (!target) return;

  target.classList.remove("hidden");

  for (const a of document.querySelectorAll("#sidebar a")) {
    a.classList.toggle("active", a.dataset.page === name);
  }

  $("scopeBar").classList.toggle(
    "hidden",
    !SCOPED_PAGES.includes(name)
  );

  renderPage();
}

for (const a of document.querySelectorAll("#sidebar a")) {
  a.onclick = () => showPage(a.dataset.page);
}

for (const b of document.querySelectorAll("#scopeBar button")) {
  b.onclick = () => {
    scope = b.dataset.scope;

    for (const x of document.querySelectorAll("#scopeBar button")) {
      x.classList.toggle("on", x === b);
    }

    renderPage();
  };
}

function setThemeText() {
  $("themeBtn").textContent =
    document.body.classList.contains("dark")
      ? "☀ Light mode"
      : "🌙 Dark mode";
}

$("themeBtn").onclick = function () {
  document.body.classList.toggle("dark");

  localStorage.setItem(
    "ledger_dark",
    document.body.classList.contains("dark")
  );

  setThemeText();
};

if (localStorage.getItem("ledger_dark") === "true") {
  document.body.classList.add("dark");
}

setThemeText();

// ---------- 20. CLOUD CONNECTION ----------
window.RupeeApp = {
  setData(data) {
    S = normalizeData(data);
    editId = null;
    incomeEditId = null;

    $("date").value = todayStr();
    $("incomeDate").value = todayStr();

    clearForm();
    clearIncomeForm();
    resetBusinessForm();
    resetProjectForm();

    showPage("dashboard");
  },

  getData() {
    return S;
  }
};

// Initial screen setup. auth.js loads the signed-in user's data.
$("date").value = todayStr();
$("incomeDate").value = todayStr();
fillCats();
resetBusinessForm();
resetProjectForm();
syncLinks("expense", $("type").value === "Business");
syncLinks("income", $("incomeSource").value === "Business");