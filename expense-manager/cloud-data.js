/* =====================================================
   RUPEE LEDGER - SUPABASE CLOUD DATABASE
   Businesses + Projects + Accounts + Employees
   + Clients + Transfers
   Currency: INR
   ===================================================== */

const DEFAULT_CLOUD_CATS = {
  Personal: [
    "Food & Dining", "Shopping", "Groceries", "Transportation",
    "Fuel", "Medical", "Education", "Entertainment",
    "Bills & Utilities", "Travel", "Personal Care", "Other"
  ],
  Business: [
    "Office Expenses", "Marketing & Advertising", "Employee Salaries",
    "Travel & Transportation", "Software & Subscriptions",
    "Client Meetings", "Equipment", "Rent", "Business Purchases",
    "Miscellaneous"
  ]
};

window.RupeeCloud = {
  async getUser() {
    const client = window.supabaseClient;
    if (!client) throw new Error("Supabase connection is missing.");

    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    if (!data.user) throw new Error("Please log in first.");

    return data.user;
  },

  async load() {
    const client = window.supabaseClient;
    const user = await this.getUser();
    const uid = user.id;

    const tables = [
      "expenses", "income", "categories", "budgets",
      "businesses", "projects", "accounts", "employees",
      "clients", "transfers"
    ];

    const results = await Promise.all(
      tables.map(table =>
        client.from(table).select("*").eq("user_id", uid)
      )
    );

    for (const r of results) {
      if (r.error) throw r.error;
    }

    const [
      expenses, income, categories, budgets,
      businesses, projects, accounts, employees,
      clients, transfers
    ] = results.map(r => r.data || []);

    let categoryRows = categories;

    if (!categoryRows.length) {
      const defaults = [
        ...DEFAULT_CLOUD_CATS.Personal.map(name => ({
          user_id: uid, name, expense_type: "Personal"
        })),
        ...DEFAULT_CLOUD_CATS.Business.map(name => ({
          user_id: uid, name, expense_type: "Business"
        }))
      ];

      const { data, error } = await client
        .from("categories")
        .insert(defaults)
        .select("*");

      if (error) throw error;
      categoryRows = data || [];
    }

    const cats = { Personal: [], Business: [] };

    for (const c of categoryRows) {
      if (cats[c.expense_type] &&
          !cats[c.expense_type].includes(c.name)) {
        cats[c.expense_type].push(c.name);
      }
    }

    const tx = expenses.map(e => ({
      id: e.id,
      title: e.title,
      amount: Number(e.amount),
      date: e.expense_date,
      type: e.expense_type,
      category: e.category,
      payment: e.payment_method || "",
      notes: e.notes || "",
      receipt: e.receipt_path || "",
      businessId: e.business_id || null,
      projectId: e.project_id || null,
      accountId: e.account_id || null,
      employeeId: e.employee_id || null
    }));

    const inc = income.map(i => ({
      id: i.id,
      source: i.source,
      amount: Number(i.amount),
      date: i.income_date,
      note: i.note || "",
      businessId: i.business_id || null,
      projectId: i.project_id || null,
      accountId: i.account_id || null,
      clientId: i.client_id || null
    }));

    const biz = businesses.map(b => ({
      id: b.id,
      name: b.name,
      business_type: b.business_type || "Other",
      currency: b.currency || "INR",
      description: b.description || ""
    }));

    const projs = projects.map(p => ({
      id: p.id,
      businessId: p.business_id,
      clientId: p.client_id || null,
      name: p.name,
      clientName: p.client_name || "",
      description: p.description || "",
      startDate: p.start_date || "",
      endDate: p.end_date || "",
      budget: Number(p.budget || 0),
      status: p.status || "Active"
    }));

    const accs = accounts.map(a => ({
      id: a.id,
      name: a.name,
      accountType: a.account_type || "Bank Account",
      bankName: a.bank_name || "",
      accountNo: a.account_no || "",
      openingBalance: Number(a.opening_balance || 0)
    }));

    const emps = employees.map(e => ({
      id: e.id,
      businessId: e.business_id || null,
      name: e.name,
      role: e.role || "",
      monthlySalary: Number(e.monthly_salary || 0),
      joinDate: e.join_date || "",
      phone: e.phone || "",
      status: e.status || "Active"
    }));

    const clis = clients.map(c => ({
      id: c.id,
      name: c.name,
      company: c.company || "",
      phone: c.phone || "",
      email: c.email || "",
      address: c.address || "",
      notes: c.notes || "",
      status: c.status || "Active"
    }));

    const trfs = transfers.map(t => ({
      id: t.id,
      fromAccountId: t.from_account_id,
      toAccountId: t.to_account_id,
      amount: Number(t.amount),
      date: t.transfer_date,
      note: t.note || ""
    }));

    const bud = { overall: 0, Personal: 0, Business: 0, cat: {} };

    const now = new Date();
    const monthStart =
      now.getFullYear() + "-" +
      String(now.getMonth() + 1).padStart(2, "0") + "-01";

    for (const b of budgets) {
      if (b.month_start !== monthStart) continue;

      if (b.scope === "overall") bud.overall = Number(b.amount);
      if (b.scope === "personal") bud.Personal = Number(b.amount);
      if (b.scope === "business") bud.Business = Number(b.amount);

      if (b.scope === "category" && b.category) {
        const sep = b.category.indexOf("|");
        const key = sep >= 0
          ? b.category
          : (cats.Personal.includes(b.category)
              ? "Personal|" : "Business|") + b.category;

        bud.cat[key] = Number(b.amount);
      }
    }

    return {
      tx, inc, cats, bud,
      businesses: biz,
      projects: projs,
      accounts: accs,
      employees: emps,
      clients: clis,
      transfers: trfs
    };
  },

  async save(state) {
    const user = await this.getUser();
    const uid = user.id;

    const businessRows = (state.businesses || []).map(b => ({
      id: b.id,
      user_id: uid,
      name: b.name,
      business_type: b.business_type || "Other",
      currency: "INR",
      description: b.description || ""
    }));

    const validBiz = new Set(businessRows.map(b => b.id));
    const bizOrNull = id => (id && validBiz.has(id)) ? id : null;

    const clientRows = (state.clients || []).map(c => ({
      id: c.id,
      user_id: uid,
      name: c.name,
      company: c.company || "",
      phone: c.phone || "",
      email: c.email || "",
      address: c.address || "",
      notes: c.notes || "",
      status: c.status || "Active"
    }));

    const validCli = new Set(clientRows.map(c => c.id));
    const cliOrNull = id => (id && validCli.has(id)) ? id : null;

    const projectRows = (state.projects || [])
      .filter(p => validBiz.has(p.businessId))
      .map(p => ({
        id: p.id,
        user_id: uid,
        business_id: p.businessId,
        client_id: cliOrNull(p.clientId),
        name: p.name,
        client_name: p.clientName || "",
        description: p.description || "",
        start_date: p.startDate || null,
        end_date: p.endDate || null,
        budget: Number(p.budget || 0),
        status: p.status || "Active"
      }));

    const validProj = new Set(projectRows.map(p => p.id));
    const projOrNull = id => (id && validProj.has(id)) ? id : null;

    const accountRows = (state.accounts || []).map(a => ({
      id: a.id,
      user_id: uid,
      name: a.name,
      account_type: a.accountType || "Bank Account",
      bank_name: a.bankName || "",
      account_no: a.accountNo || "",
      opening_balance: Number(a.openingBalance || 0)
    }));

    const validAcc = new Set(accountRows.map(a => a.id));
    const accOrNull = id => (id && validAcc.has(id)) ? id : null;

    const employeeRows = (state.employees || []).map(e => ({
      id: e.id,
      user_id: uid,
      business_id: bizOrNull(e.businessId),
      name: e.name,
      role: e.role || "",
      monthly_salary: Number(e.monthlySalary || 0),
      join_date: e.joinDate || null,
      phone: e.phone || "",
      status: e.status || "Active"
    }));

    const validEmp = new Set(employeeRows.map(e => e.id));
    const empOrNull = id => (id && validEmp.has(id)) ? id : null;

    const transferRows = (state.transfers || [])
      .filter(t =>
        validAcc.has(t.fromAccountId) &&
        validAcc.has(t.toAccountId) &&
        t.fromAccountId !== t.toAccountId &&
        Number(t.amount) > 0
      )
      .map(t => ({
        id: t.id,
        user_id: uid,
        from_account_id: t.fromAccountId,
        to_account_id: t.toAccountId,
        amount: Number(t.amount),
        transfer_date: t.date,
        note: t.note || ""
      }));

    const expenseRows = (state.tx || []).map(e => ({
      id: e.id,
      user_id: uid,
      title: e.title,
      amount: e.amount,
      expense_date: e.date,
      expense_type: e.type,
      category: e.category,
      payment_method: e.payment || "",
      notes: e.notes || "",
      receipt_path: e.receipt || "",
      business_id: bizOrNull(e.businessId),
      project_id: projOrNull(e.projectId),
      account_id: accOrNull(e.accountId),
      employee_id: empOrNull(e.employeeId)
    }));

    const incomeRows = (state.inc || []).map(i => ({
      id: i.id,
      user_id: uid,
      source: i.source,
      amount: i.amount,
      income_date: i.date,
      note: i.note || "",
      business_id: bizOrNull(i.businessId),
      project_id: projOrNull(i.projectId),
      account_id: accOrNull(i.accountId),
      client_id: cliOrNull(i.clientId)
    }));

    // 1) Parents first, then linked records.
    await this.upsertOwned("businesses", businessRows);
    await this.upsertOwned("clients", clientRows);
    await this.upsertOwned("accounts", accountRows);
    await this.upsertOwned("projects", projectRows);
    await this.upsertOwned("employees", employeeRows);
    await this.upsertOwned("transfers", transferRows);
    await this.upsertOwned("expenses", expenseRows);
    await this.upsertOwned("income", incomeRows);

    // 2) Delete removed records (children first, parents last).
    await this.deleteMissing("expenses", expenseRows, uid);
    await this.deleteMissing("income", incomeRows, uid);
    await this.deleteMissing("transfers", transferRows, uid);
    await this.deleteMissing("employees", employeeRows, uid);
    await this.deleteMissing("projects", projectRows, uid);
    await this.deleteMissing("accounts", accountRows, uid);
    await this.deleteMissing("clients", clientRows, uid);
    await this.deleteMissing("businesses", businessRows, uid);

    await this.saveCategories(state.cats || DEFAULT_CLOUD_CATS, uid);
    await this.saveBudgets(state.bud || {}, uid);

    return true;
  },

  async upsertOwned(table, rows) {
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);

      const { error } = await window.supabaseClient
        .from(table)
        .upsert(chunk, { onConflict: "id" });

      if (error) throw error;
    }
  },

  // Only touches rows that belong to this user (user_id filter).
  async deleteMissing(table, rows, uid) {
    const { data, error } = await window.supabaseClient
      .from(table)
      .select("id")
      .eq("user_id", uid);

    if (error) throw error;

    const keep = new Set(rows.map(r => r.id));
    const remove = (data || [])
      .map(r => r.id)
      .filter(id => !keep.has(id));

    for (let i = 0; i < remove.length; i += 100) {
      const chunk = remove.slice(i, i + 100);

      const { error: delError } = await window.supabaseClient
        .from(table)
        .delete()
        .eq("user_id", uid)
        .in("id", chunk);

      if (delError) throw delError;
    }
  },

  async saveCategories(cats, uid) {
    const client = window.supabaseClient;

    const { data: oldRows, error: readError } = await client
      .from("categories")
      .select("*")
      .eq("user_id", uid);

    if (readError) throw readError;

    const rows = [];

    for (const type of ["Personal", "Business"]) {
      for (const name of cats[type] || []) {
        rows.push({ user_id: uid, name, expense_type: type });
      }
    }

    if (rows.length) {
      const { error } = await client
        .from("categories")
        .upsert(rows, { onConflict: "user_id,name,expense_type" });

      if (error) throw error;
    }

    const keep = new Set(rows.map(r => r.expense_type + "|" + r.name));

    for (const old of oldRows || []) {
      if (!keep.has(old.expense_type + "|" + old.name)) {
        const { error } = await client
          .from("categories")
          .delete()
          .eq("id", old.id)
          .eq("user_id", uid);

        if (error) throw error;
      }
    }
  },

  async saveBudgets(bud, uid) {
    const client = window.supabaseClient;
    const now = new Date();

    const monthStart =
      now.getFullYear() + "-" +
      String(now.getMonth() + 1).padStart(2, "0") + "-01";

    const rows = [];

    const add = (scope, category, amount) => {
      if (Number(amount) > 0) {
        rows.push({
          user_id: uid,
          month_start: monthStart,
          scope,
          category: category || "",
          amount: Number(amount)
        });
      }
    };

    add("overall", "", bud.overall);
    add("personal", "", bud.Personal);
    add("business", "", bud.Business);

    for (const [key, amount] of Object.entries(bud.cat || {})) {
      add("category", key, amount);
    }

    const { error: delError } = await client
      .from("budgets")
      .delete()
      .eq("user_id", uid)
      .eq("month_start", monthStart);

    if (delError) throw delError;

    if (rows.length) {
      const { error } = await client.from("budgets").insert(rows);
      if (error) throw error;
    }
  }
};