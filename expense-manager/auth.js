
/* =====================================================
   RUPEE LEDGER - SUPABASE AUTHENTICATION
   Login, Sign Up and Session Management
   ===================================================== */

const authClient = window.supabaseClient;

const authScreen = document.getElementById("authScreen");
const authForm = document.getElementById("authForm");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authSubmit = document.getElementById("authSubmit");
const authMessage = document.getElementById("authMessage");
const loginTab = document.getElementById("loginTab");
const signupTab = document.getElementById("signupTab");
const logoutBtn = document.getElementById("logoutBtn");

let authMode = "login";
let dashboardLoading = false;

function showAuthMessage(message, isError = true) {
    authMessage.textContent = message;
    authMessage.style.color = isError ? "#dc2626" : "#16a34a";
}

function setAuthMode(mode) {
    authMode = mode;
    authMessage.textContent = "";

    if (mode === "login") {
        loginTab.classList.add("active");
        signupTab.classList.remove("active");
        authSubmit.textContent = "Login";
    } else {
        signupTab.classList.add("active");
        loginTab.classList.remove("active");
        authSubmit.textContent = "Create Account";
    }
}

function showLogin() {
    authScreen.classList.remove("hidden");
    document.getElementById("sidebar").classList.add("hidden");
    document.querySelector("main").classList.add("hidden");
}

async function showDashboard() {
    if (dashboardLoading) return false;

    dashboardLoading = true;

    try {
        const cloudData = await window.RupeeCloud.load();

        window.RupeeApp.setData(cloudData);

        authScreen.classList.add("hidden");
        document.getElementById("sidebar").classList.remove("hidden");
        document.querySelector("main").classList.remove("hidden");

        showPage("dashboard");
        return true;

    } catch (error) {
        console.error("Cloud loading error:", error);
        showLogin();
        showAuthMessage("Could not load your data: " + error.message);
        return false;

    } finally {
        dashboardLoading = false;
    }
}

loginTab.addEventListener("click", () => setAuthMode("login"));
signupTab.addEventListener("click", () => setAuthMode("signup"));

authForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (!authClient) {
        showAuthMessage("Supabase connection missing. Check supabase-config.js.");
        return;
    }

    const email = authEmail.value.trim();
    const password = authPassword.value;

    if (!email || !password) {
        showAuthMessage("Please enter your email and password.");
        return;
    }

    authSubmit.disabled = true;
    authSubmit.textContent = "Please wait...";
    authMessage.textContent = "";

    try {
        if (authMode === "login") {
            const { error } = await authClient.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            const loaded = await showDashboard();

            if (loaded) {
                showAuthMessage("Login successful!", false);
            }

        } else {
            const { data, error } = await authClient.auth.signUp({
                email,
                password
            });

            if (error) throw error;

            if (data.session) {
                const loaded = await showDashboard();

                if (loaded) {
                    showAuthMessage("Account created successfully!", false);
                }
            } else {
                showAuthMessage(
                    "Account created! Check your email if confirmation is required.",
                    false
                );
            }
        }

    } catch (error) {
        showAuthMessage(error.message);

    } finally {
        authSubmit.disabled = false;
        authSubmit.textContent =
            authMode === "login" ? "Login" : "Create Account";
    }
});

async function checkSession() {
    if (!authClient) {
        showLogin();
        showAuthMessage("Supabase connection not found.");
        return;
    }

    showLogin();

    const { data, error } = await authClient.auth.getSession();

    if (error) {
        showAuthMessage(error.message);
        return;
    }

    if (data.session) {
        await showDashboard();
    }
}

if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
        logoutBtn.disabled = true;

        try {
            const { error } = await authClient.auth.signOut();

            if (error) throw error;

            showLogin();
            authForm.reset();
            setAuthMode("login");

        } catch (error) {
            alert("Logout failed: " + error.message);

        } finally {
            logoutBtn.disabled = false;
        }
    });
}

checkSession();
