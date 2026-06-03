(() => {
  "use strict";

  const STORAGE_KEY = "softBloomJournal.v1";
  const today = () => new Date().toISOString().slice(0, 10);
  const currentMonth = () => today().slice(0, 7);
  const currentYear = () => String(new Date().getFullYear());
  const uid = (prefix) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));

  const tabs = [
    ["dashboard", "Dashboard"],
    ["daily", "Daily Journal"],
    ["gratitude", "Gratitude"],
    ["goals", "Goals"],
    ["habits", "Habits"],
    ["achievements", "Achievements"],
    ["weekly", "Weekly Review"],
    ["monthly", "Monthly Review"],
    ["yearly", "Yearly Review"],
    ["brain", "Brain Dump"],
    ["vision", "Vision Board"],
    ["wishlist", "Wishlist"],
    ["money", "Money"],
    ["selfcare", "Self Care"],
    ["settings", "Settings"]
  ];

  const defaultHabits = ["Quran Reading", "Water Intake", "Exercise", "Reading", "Sleep", "Skincare"];
  let state = loadState();
  let activeTab = "dashboard";
  let activeBrainId = state.brainDumps[0]?.id || "";
  let modalContext = null;
  let toastTimer = null;
  let charts = {};

  function defaultState() {
    return {
      version: 1,
      settings: {
        name: "",
        dailyGoal: 3,
        darkMode: false
      },
      dailyEntries: {},
      gratitude: [
        { id: uid("grat"), date: today(), text: "A quiet morning and a fresh page." },
        { id: uid("grat"), date: today(), text: "The chance to grow gently today." }
      ],
      goals: {
        short: [
          { id: uid("sg"), goal: "Complete this week's journal entries", category: "Personal", deadline: today(), progress: 40, status: "In progress" }
        ],
        long: [
          { id: uid("lg"), goal: "Build a peaceful daily routine", why: "It supports my faith, health and focus.", targetDate: today(), progress: 25, status: "In progress" }
        ]
      },
      habits: defaultHabits.map((name) => ({ id: uid("habit"), name, checks: {} })),
      achievements: [
        { id: uid("ach"), date: today(), achievement: "Started a personal growth journal", category: "Personal", notes: "A meaningful first step." }
      ],
      weeklyReviews: [],
      monthlyReviews: [],
      yearlyReviews: [],
      brainDumps: [
        { id: uid("brain"), date: today(), title: "First thoughts", tags: "reflection", content: "Write freely here. This space auto-saves as you type." }
      ],
      vision: [
        { id: uid("vision"), type: "Dreams", title: "A calmer daily rhythm", description: "More reflection, more intention, less rushing." },
        { id: uid("vision"), type: "Motivational quotes", title: "Grow softly", description: "Small consistent steps still count." }
      ],
      wishlist: [],
      money: {
        income: [],
        expenses: [],
        savings: []
      },
      selfCare: [
        { id: uid("care"), name: "Hair wash day", category: "Hair", day: "Sunday", date: today(), notes: "Wash, deep condition, detangle and style.", checks: {} },
        { id: uid("care"), name: "Body care shower", category: "Body", day: "Any day", date: today(), notes: "Exfoliate, moisturise and reset.", checks: {} },
        { id: uid("care"), name: "Skincare routine", category: "Beauty", day: "Any day", date: today(), notes: "Cleanse, treat, moisturise, SPF in the morning.", checks: {} },
        { id: uid("care"), name: "House cleaning reset", category: "Home", day: "Saturday", date: today(), notes: "Floors, surfaces, laundry and fresh air.", checks: {} },
        { id: uid("care"), name: "Make bed", category: "Home", day: "Any day", date: today(), notes: "A tiny morning win.", checks: {} }
      ]
    };
  }

  function loadState() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return defaultState();
      return normalize(JSON.parse(stored));
    } catch (error) {
      console.warn("Could not load journal data", error);
      return defaultState();
    }
  }

  function normalize(data) {
    const base = defaultState();
    return {
      ...base,
      ...data,
      settings: { ...base.settings, ...(data.settings || {}) },
      dailyEntries: data.dailyEntries || {},
      goals: {
        short: Array.isArray(data.goals?.short) ? data.goals.short : base.goals.short,
        long: Array.isArray(data.goals?.long) ? data.goals.long : base.goals.long
      },
      gratitude: Array.isArray(data.gratitude) ? data.gratitude : base.gratitude,
      habits: Array.isArray(data.habits) ? data.habits : base.habits,
      achievements: Array.isArray(data.achievements) ? data.achievements : base.achievements,
      weeklyReviews: Array.isArray(data.weeklyReviews) ? data.weeklyReviews : base.weeklyReviews,
      monthlyReviews: Array.isArray(data.monthlyReviews) ? data.monthlyReviews : base.monthlyReviews,
      yearlyReviews: Array.isArray(data.yearlyReviews) ? data.yearlyReviews : base.yearlyReviews,
      brainDumps: Array.isArray(data.brainDumps) ? data.brainDumps : base.brainDumps,
      vision: Array.isArray(data.vision) ? data.vision : base.vision,
      wishlist: Array.isArray(data.wishlist) ? data.wishlist : base.wishlist,
      money: {
        income: Array.isArray(data.money?.income) ? data.money.income : base.money.income,
        expenses: Array.isArray(data.money?.expenses) ? data.money.expenses : base.money.expenses,
        savings: Array.isArray(data.money?.savings) ? data.money.savings : base.money.savings
      },
      selfCare: Array.isArray(data.selfCare) ? data.selfCare.map((item) => ({ ...item, checks: item.checks || {} })) : base.selfCare
    };
  }

  function saveState(message) {
    state.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (message) showToast(message);
  }

  function init() {
    applyTheme();
    buildNav();
    bindEvents();
    $("#dailyDate").value = today();
    $("#gratitudeForm").date.value = today();
    $("[name='weekOf']").value = weekStart(today());
    $("[name='monthOf']").value = currentMonth();
    $("[name='yearOf']").value = currentYear();
    $("#moneyMonth").value = currentMonth();
    $("#incomeForm").date.value = today();
    $("#expenseForm").date.value = today();
    $("#selfCareDate").value = today();
    $("#brainDate").value = today();
    renderAll();
  }

  function bindEvents() {
    $("#mobileMenuBtn").addEventListener("click", openMobileNav);
    $("#mobileNavBackdrop").addEventListener("click", closeMobileNav);
    $("#themeToggle").addEventListener("click", () => {
      state.settings.darkMode = !state.settings.darkMode;
      saveState("Theme updated");
      applyTheme();
    });

    $("#loadTodayBtn").addEventListener("click", () => {
      $("#dailyDate").value = today();
      loadDailyEntry(today());
      showToast("Today loaded");
    });

    $("#dailyDate").addEventListener("change", (event) => loadDailyEntry(event.target.value));
    $("#dailyForm").addEventListener("input", debounce(saveDailyFromForm, 280));
    $("#dailyForm").addEventListener("submit", (event) => {
      event.preventDefault();
      saveDailyFromForm();
      showToast("Daily entry saved");
    });

    $("#gratitudeForm").addEventListener("submit", addGratitude);
    $("#gratitudeSearch").addEventListener("input", renderGratitude);
    $("#habitForm").addEventListener("submit", addHabit);
    $("#weeklyForm").addEventListener("input", debounce(saveWeeklyFromForm, 300));
    $("#weeklyForm").addEventListener("submit", (event) => {
      event.preventDefault();
      saveWeeklyFromForm();
      showToast("Weekly review saved");
    });
    const saveMonthlyDebounced = debounce(saveMonthlyFromForm, 300);
    const saveYearlyDebounced = debounce(saveYearlyFromForm, 300);
    $("#monthlyForm").addEventListener("input", (event) => {
      if (event.target.name !== "monthOf") saveMonthlyDebounced();
    });
    $("#monthlyForm").addEventListener("submit", (event) => {
      event.preventDefault();
      saveMonthlyFromForm();
      showToast("Monthly review saved");
    });
    $("[name='monthOf']").addEventListener("change", (event) => loadMonthlyEntry(event.target.value));
    $("#yearlyForm").addEventListener("input", (event) => {
      if (event.target.name !== "yearOf") saveYearlyDebounced();
    });
    $("#yearlyForm").addEventListener("submit", (event) => {
      event.preventDefault();
      saveYearlyFromForm();
      showToast("Yearly review saved");
    });
    $("[name='yearOf']").addEventListener("change", (event) => loadYearlyEntry(event.target.value));

    $("#newBrainEntryBtn").addEventListener("click", newBrainEntry);
    $("#brainSearch").addEventListener("input", renderBrainList);
    $("#brainDateFilter").addEventListener("change", renderBrainList);
    $("#brainTitle").addEventListener("input", debounce(saveBrainEditor, 260));
    $("#brainTags").addEventListener("input", debounce(saveBrainEditor, 260));
    $("#brainDate").addEventListener("change", saveBrainEditor);
    $("#brainEditor").addEventListener("input", debounce(saveBrainEditor, 260));
    $$(".editor-toolbar button").forEach((button) => {
      button.addEventListener("click", () => {
        document.execCommand(button.dataset.command, false, null);
        $("#brainEditor").focus();
        saveBrainEditor();
      });
    });

    $("#addAchievementBtn").addEventListener("click", () => openModal("achievement"));
    $("#addVisionBtn").addEventListener("click", () => openModal("vision"));
    $("#addWishlistBtn").addEventListener("click", () => openModal("wishlist"));
    $("#wishlistSearch").addEventListener("input", renderWishlist);
    $("#moneyMonth").addEventListener("change", renderMoney);
    $("#incomeForm").addEventListener("submit", addIncome);
    $("#expenseForm").addEventListener("submit", addExpense);
    $("#savingForm").addEventListener("submit", addSaving);
    $("#selfCareForm").addEventListener("submit", addSelfCare);
    $("#settingsForm").addEventListener("input", debounce(saveSettings, 260));
    $("#exportBtn").addEventListener("click", exportData);
    $("#importFile").addEventListener("change", importData);
    $("#resetBtn").addEventListener("click", resetData);
    $("#globalSearch").addEventListener("input", debounce(renderGlobalSearch, 160));

    $("#closeModalBtn").addEventListener("click", closeModal);
    $("#cancelModalBtn").addEventListener("click", closeModal);
    $("#modalForm").addEventListener("submit", submitModal);
    document.addEventListener("change", previewModalImage);

    document.addEventListener("click", handleDocumentClick);
    document.addEventListener("input", handleDocumentInput);
    document.addEventListener("change", handleDocumentChange);
  }

  function buildNav() {
    $("#sideNav").innerHTML = tabs.map(([id, label], index) => `
      <button class="nav-btn ${id === activeTab ? "active" : ""}" type="button" data-tab="${id}">
        <span>${label}</span>
        <span>${String(index + 1).padStart(2, "0")}</span>
      </button>
    `).join("");

    $("#quickCards").innerHTML = tabs.filter(([id]) => id !== "dashboard").map(([id, label]) => `
      <button class="quick-card" type="button" data-tab="${id}">
        <strong>${label}</strong>
        <p>${quickCopy(id)}</p>
      </button>
    `).join("");
  }

  function quickCopy(id) {
    return {
      daily: "Morning intentions and evening reflection.",
      gratitude: "Collect simple moments of thankfulness.",
      goals: "Track short and long-term progress.",
      habits: "Check daily rituals and streaks.",
      achievements: "Save wins in every category.",
      weekly: "Review the week and reset.",
      monthly: "Celebrate wins and set next month's focus.",
      yearly: "Reflect on growth, lessons and next year.",
      brain: "Free-write with tags and search.",
      vision: "Dreams, life goals and future plans.",
      wishlist: "Pictures, prices and bought checkboxes.",
      money: "Monthly income, expenses and saving pots.",
      selfcare: "Plan hair, body, home and skincare rituals.",
      settings: "Export, import and personalize."
    }[id] || "Open section";
  }

  function handleDocumentClick(event) {
    const tabButton = event.target.closest("[data-tab]");
    if (tabButton) {
      switchTab(tabButton.dataset.tab);
      closeMobileNav();
      return;
    }

    const action = event.target.closest("[data-action]");
    if (!action) return;
    const { action: name, id, type, group } = action.dataset;

    if (name === "delete-gratitude") deleteById("gratitude", id);
    if (name === "add-goal") addGoal(group);
    if (name === "delete-goal") deleteGoal(group, id);
    if (name === "delete-habit") deleteById("habits", id);
    if (name === "edit-achievement") openModal("achievement", id);
    if (name === "delete-achievement") deleteById("achievements", id);
    if (name === "select-brain") selectBrain(id);
    if (name === "delete-brain") deleteBrain(id);
    if (name === "edit-vision") openModal("vision", id);
    if (name === "delete-vision") deleteById("vision", id);
    if (name === "edit-wishlist") openModal("wishlist", id);
    if (name === "delete-wishlist") deleteById("wishlist", id);
    if (name === "delete-income") deleteMoneyItem("income", id);
    if (name === "delete-expense") deleteMoneyItem("expenses", id);
    if (name === "delete-saving") deleteMoneyItem("savings", id);
    if (name === "delete-selfcare") deleteById("selfCare", id);
    if (name === "delete-weekly") deleteById("weeklyReviews", id);
    if (name === "delete-monthly") deleteById("monthlyReviews", id);
    if (name === "delete-yearly") deleteById("yearlyReviews", id);
    if (name === "go-result") switchTab(type);
  }

  function handleDocumentInput(event) {
    const el = event.target;
    if (el.matches("[data-goal-field]")) {
      const goal = state.goals[el.dataset.group].find((item) => item.id === el.dataset.id);
      if (goal) {
        goal[el.dataset.goalField] = el.dataset.goalField === "progress" ? Number(el.value || 0) : el.value;
        saveState();
        renderDashboard();
      }
    }
    if (el.matches("[data-selfcare-field]")) {
      const ritual = state.selfCare.find((item) => item.id === el.dataset.id);
      if (ritual) {
        ritual[el.dataset.selfcareField] = el.value;
        saveState();
      }
    }
  }

  function handleDocumentChange(event) {
    const el = event.target;
    if (el.matches("[data-habit-check]")) {
      const habit = state.habits.find((item) => item.id === el.dataset.id);
      if (habit) {
        habit.checks[el.dataset.date] = el.checked;
        saveState();
        renderHabits();
        renderDashboard();
      }
    }
    if (el.matches("[data-goal-field]")) {
      renderGoals();
      saveState("Goal saved");
    }
    if (el.matches("[data-selfcare-field]")) {
      const ritual = state.selfCare.find((item) => item.id === el.dataset.id);
      if (ritual) {
        ritual[el.dataset.selfcareField] = el.value;
        saveState("Self care saved");
        renderSelfCare();
      }
    }
    if (el.matches("[data-wishlist-bought]")) {
      const item = state.wishlist.find((wish) => wish.id === el.dataset.id);
      if (item) {
        item.bought = el.checked;
        saveState("Wishlist updated");
        renderWishlist();
        renderDashboard();
      }
    }
    if (el.matches("[data-expense-paid]")) {
      const item = state.money.expenses.find((expense) => expense.id === el.dataset.id);
      if (item) {
        item.paid = el.checked;
        saveState("Expense updated");
        renderMoney();
        renderDashboard();
      }
    }
    if (el.matches("[data-selfcare-check]")) {
      const ritual = state.selfCare.find((item) => item.id === el.dataset.id);
      if (ritual) {
        ritual.checks[today()] = el.checked;
        saveState("Self care updated");
        renderSelfCare();
        renderDashboard();
      }
    }
  }

  function switchTab(id) {
    activeTab = id;
    $$(".tab-section").forEach((section) => section.classList.toggle("active", section.id === id));
    $$(".nav-btn").forEach((button) => button.classList.toggle("active", button.dataset.tab === id));
    $("#pageTitle").textContent = tabs.find((tab) => tab[0] === id)?.[1] || "Journal";
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (id === "dashboard") renderDashboard();
  }

  function renderAll() {
    renderHeader();
    buildNav();
    loadDailyEntry($("#dailyDate").value || today());
    loadWeeklyEntry($("[name='weekOf']").value || weekStart(today()));
    loadMonthlyEntry($("[name='monthOf']").value || currentMonth());
    loadYearlyEntry($("[name='yearOf']").value || currentYear());
    renderDashboard();
    renderGratitude();
    renderGoals();
    renderHabits();
    renderAchievements();
    renderWeeklyList();
    renderMonthlyList();
    renderYearlyList();
    renderBrainList();
    selectBrain(activeBrainId || state.brainDumps[0]?.id || "");
    renderVision();
    renderWishlist();
    renderMoney();
    renderSelfCare();
    renderSettings();
  }

  function renderHeader() {
    const now = new Date();
    $("#todayLabel").textContent = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    $("#dateHero").textContent = now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    $("#dashboardHeading").textContent = state.settings.name ? `Welcome back, ${state.settings.name}.` : "Welcome back, lovely.";
  }

  function renderDashboard() {
    const stats = computeStats();
    $("#streakCount").textContent = stats.streak;
    $("#sideStreak").textContent = `${stats.streak} day${stats.streak === 1 ? "" : "s"}`;

    $("#dashboardStats").innerHTML = [
      statCard("Journal Entries", stats.totalJournalEntries, "Daily, review and brain dump entries."),
      statCard("Gratitude", stats.gratitudeEntries, "Thankful moments saved."),
      statCard("Habits Done", stats.habitsCompleted, "Checks this week."),
      statCard("Goal Rate", `${stats.goalRate}%`, "Average goal progress."),
      statCard("Achievements", stats.achievementCount, "Wins documented."),
      statCard("Savings", formatCurrency(stats.monthlySavings), "Saved this month."),
      statCard("Wishlist", `${stats.wishlistBought}/${stats.wishlistTotal}`, "Bought from your list."),
      statCard("Self Care", `${stats.selfCareProgress}%`, "Done today.")
    ].join("");

    $("#dailyProgress").innerHTML = [
      progressItem("Daily journal", stats.todayJournalProgress, `${stats.todayJournalProgress}% complete`),
      progressItem("Habits today", stats.todayHabitProgress, `${stats.todayHabitProgress}% checked`),
      progressItem("Goal completion", stats.goalRate, `${stats.goalRate}% average progress`),
      progressItem("Self care today", stats.selfCareProgress, `${stats.selfCareDone} of ${stats.selfCareTotal} done`)
    ].join("");

    renderCharts(stats);
  }

  function statCard(label, value, copy) {
    return `<article class="stat-card"><span class="small-label">${label}</span><strong>${value}</strong><p>${copy}</p></article>`;
  }

  function progressItem(label, value, copy) {
    return `
      <div class="progress-item">
        <div><span>${label}</span><span>${copy}</span></div>
        <progress max="100" value="${Math.min(100, Math.max(0, value))}">${value}%</progress>
      </div>
    `;
  }

  function saveDailyFromForm() {
    const form = $("#dailyForm");
    const data = Object.fromEntries(new FormData(form).entries());
    const date = data.date || today();
    state.dailyEntries[date] = { ...data, date, updatedAt: new Date().toISOString() };
    saveState();
    $("#dailySaveStatus").textContent = "Saved just now";
    renderDashboard();
  }

  function loadDailyEntry(date) {
    const entry = state.dailyEntries[date] || { date };
    const form = $("#dailyForm");
    form.date.value = date;
    ["morningGrateful", "lookingForward", "priorities", "intention", "helpWith", "achievement", "bestMoment", "learned", "improve", "reflection"].forEach((key) => {
      form[key].value = entry[key] || "";
    });
  }

  function addGratitude(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    state.gratitude.unshift({ id: uid("grat"), date: data.date || today(), text: data.text.trim() });
    event.currentTarget.reset();
    event.currentTarget.date.value = today();
    saveState("Gratitude saved");
    renderGratitude();
    renderDashboard();
  }

  function renderGratitude() {
    const term = $("#gratitudeSearch").value.toLowerCase();
    const entries = state.gratitude.filter((item) => `${item.date} ${item.text}`.toLowerCase().includes(term));
    $("#gratitudeList").innerHTML = entries.length ? entries.map((item) => `
      <article class="entry-card">
        <div class="entry-meta"><span>${formatDate(item.date)}</span><span>Gratitude</span></div>
        <p>${escapeHTML(item.text)}</p>
        <div class="row-actions"><button class="btn small secondary" type="button" data-action="delete-gratitude" data-id="${item.id}">Delete</button></div>
      </article>
    `).join("") : emptyState("No gratitude entries found.");
  }

  function renderGoals() {
    $("#shortGoalsTable").innerHTML = goalTable("short", ["Goal", "Category", "Deadline", "Progress %", "Status"]);
    $("#longGoalsTable").innerHTML = goalTable("long", ["Goal", "Why It Matters", "Target Date", "Progress %", "Status"]);
  }

  function goalTable(group, headers) {
    const rows = state.goals[group].map((goal) => `
      <tr>
        <td><input data-goal-field="goal" data-group="${group}" data-id="${goal.id}" value="${escapeAttr(goal.goal)}"></td>
        <td>${group === "short"
          ? `<input data-goal-field="category" data-group="${group}" data-id="${goal.id}" value="${escapeAttr(goal.category)}">`
          : `<textarea data-goal-field="why" data-group="${group}" data-id="${goal.id}" rows="2">${escapeHTML(goal.why)}</textarea>`}
        </td>
        <td><input type="date" data-goal-field="${group === "short" ? "deadline" : "targetDate"}" data-group="${group}" data-id="${goal.id}" value="${escapeAttr(group === "short" ? goal.deadline : goal.targetDate)}"></td>
        <td><input type="number" min="0" max="100" data-goal-field="progress" data-group="${group}" data-id="${goal.id}" value="${Number(goal.progress || 0)}"></td>
        <td>
          <select data-goal-field="status" data-group="${group}" data-id="${goal.id}">
            ${["Not started", "In progress", "Completed", "Paused"].map((status) => `<option ${goal.status === status ? "selected" : ""}>${status}</option>`).join("")}
          </select>
        </td>
        <td><button class="btn small danger" type="button" data-action="delete-goal" data-group="${group}" data-id="${goal.id}">Delete</button></td>
      </tr>
    `).join("");
    return `
      <table>
        <thead><tr>${headers.map((head) => `<th>${head}</th>`).join("")}<th>Actions</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="6">${emptyState("No goals yet.")}</td></tr>`}</tbody>
      </table>
    `;
  }

  function addGoal(group) {
    const item = group === "short"
      ? { id: uid("sg"), goal: "", category: "Personal", deadline: today(), progress: 0, status: "Not started" }
      : { id: uid("lg"), goal: "", why: "", targetDate: today(), progress: 0, status: "Not started" };
    state.goals[group].push(item);
    saveState("Goal added");
    renderGoals();
  }

  function deleteGoal(group, id) {
    state.goals[group] = state.goals[group].filter((item) => item.id !== id);
    saveState("Goal deleted");
    renderGoals();
    renderDashboard();
  }

  function addHabit(event) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("name").trim();
    if (!name) return;
    state.habits.push({ id: uid("habit"), name, checks: {} });
    event.currentTarget.reset();
    saveState("Habit added");
    renderHabits();
  }

  function renderHabits() {
    const dates = weekDates(today());
    const headers = dates.map((date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" }));
    const rows = state.habits.map((habit) => `
      <tr>
        <td><strong>${escapeHTML(habit.name)}</strong></td>
        <td>
          <div class="habit-days">
            ${dates.map((date, index) => `
              <label class="day-check" title="${formatDate(date)}">
                <span class="sr-only">${headers[index]}</span>
                <input type="checkbox" data-habit-check data-id="${habit.id}" data-date="${date}" ${habit.checks[date] ? "checked" : ""}>
              </label>
            `).join("")}
          </div>
        </td>
        <td>${habitStreak(habit)}</td>
        <td>${habitCompletionRate(habit)}%</td>
        <td><button class="btn small danger" type="button" data-action="delete-habit" data-id="${habit.id}">Delete</button></td>
      </tr>
    `).join("");
    $("#habitsTable").innerHTML = `
      <table>
        <thead><tr><th>Habit Name</th><th>Daily Checkboxes</th><th>Current Streak</th><th>Completion Rate</th><th>Actions</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  function renderAchievements() {
    const rows = state.achievements.map((item) => `
      <tr>
        <td>${formatDate(item.date)}</td>
        <td>${escapeHTML(item.achievement)}</td>
        <td><span class="tag">${escapeHTML(item.category)}</span></td>
        <td>${escapeHTML(item.notes)}</td>
        <td>
          <button class="btn small secondary" type="button" data-action="edit-achievement" data-id="${item.id}">Edit</button>
          <button class="btn small danger" type="button" data-action="delete-achievement" data-id="${item.id}">Delete</button>
        </td>
      </tr>
    `).join("");
    $("#achievementsTable").innerHTML = `
      <table>
        <thead><tr><th>Date</th><th>Achievement</th><th>Category</th><th>Notes</th><th>Actions</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="5">${emptyState("No achievements yet.")}</td></tr>`}</tbody>
      </table>
    `;
  }

  function saveWeeklyFromForm() {
    const form = $("#weeklyForm");
    const data = Object.fromEntries(new FormData(form).entries());
    const weekOf = data.weekOf || weekStart(today());
    const existing = state.weeklyReviews.find((item) => item.weekOf === weekOf);
    const entry = { id: existing?.id || uid("week"), ...data, weekOf, updatedAt: new Date().toISOString() };
    if (existing) Object.assign(existing, entry);
    else state.weeklyReviews.unshift(entry);
    saveState();
    $("#weeklySaveStatus").textContent = "Saved just now";
    renderWeeklyList();
    renderDashboard();
  }

  function loadWeeklyEntry(weekOf) {
    const entry = state.weeklyReviews.find((item) => item.weekOf === weekOf) || { weekOf };
    const form = $("#weeklyForm");
    ["weekOf", "wentWell", "notWell", "grateful", "habitImproved", "habitNeedsWork", "nextGoal"].forEach((key) => {
      form[key].value = entry[key] || (key === "weekOf" ? weekOf : "");
    });
  }

  function renderWeeklyList() {
    $("#weeklyList").innerHTML = state.weeklyReviews.length ? state.weeklyReviews.map((item) => `
      <article class="entry-card">
        <div class="entry-meta"><span>Week of ${formatDate(item.weekOf)}</span><span>Review</span></div>
        <p><strong>Went well:</strong> ${escapeHTML(item.wentWell || "No notes yet")}</p>
        <p><strong>Next goal:</strong> ${escapeHTML(item.nextGoal || "No goal yet")}</p>
        <button class="btn small danger" type="button" data-action="delete-weekly" data-id="${item.id}">Delete</button>
      </article>
    `).join("") : emptyState("No weekly reviews saved yet.");
  }

  function saveMonthlyFromForm() {
    const form = $("#monthlyForm");
    const data = Object.fromEntries(new FormData(form).entries());
    const monthOf = data.monthOf || currentMonth();
    const existing = state.monthlyReviews.find((item) => item.monthOf === monthOf);
    const entry = { id: existing?.id || uid("month"), ...data, monthOf, updatedAt: new Date().toISOString() };
    if (existing) Object.assign(existing, entry);
    else state.monthlyReviews.unshift(entry);
    saveState();
    $("#monthlySaveStatus").textContent = "Saved just now";
    renderMonthlyList();
    renderDashboard();
  }

  function loadMonthlyEntry(monthOf) {
    const entry = state.monthlyReviews.find((item) => item.monthOf === monthOf) || { monthOf };
    const form = $("#monthlyForm");
    ["monthOf", "wins", "moments", "challenges", "lessons", "goalsMoved", "release", "grateful", "nextFocus"].forEach((key) => {
      form[key].value = entry[key] || (key === "monthOf" ? monthOf : "");
    });
    $("#monthlySaveStatus").textContent = "Auto-saved locally";
  }

  function renderMonthlyList() {
    $("#monthlyList").innerHTML = state.monthlyReviews.length ? state.monthlyReviews.map((item) => `
      <article class="entry-card">
        <div class="entry-meta"><span>${formatMonth(item.monthOf)}</span><span>Monthly Review</span></div>
        <p><strong>Biggest wins:</strong> ${escapeHTML(item.wins || "No notes yet")}</p>
        <p><strong>Next focus:</strong> ${escapeHTML(item.nextFocus || "No focus yet")}</p>
        <button class="btn small danger" type="button" data-action="delete-monthly" data-id="${item.id}">Delete</button>
      </article>
    `).join("") : emptyState("No monthly reviews saved yet.");
  }

  function saveYearlyFromForm() {
    const form = $("#yearlyForm");
    const data = Object.fromEntries(new FormData(form).entries());
    const yearOf = data.yearOf || currentYear();
    const existing = state.yearlyReviews.find((item) => String(item.yearOf) === String(yearOf));
    const entry = { id: existing?.id || uid("year"), ...data, yearOf, updatedAt: new Date().toISOString() };
    if (existing) Object.assign(existing, entry);
    else state.yearlyReviews.unshift(entry);
    saveState();
    $("#yearlySaveStatus").textContent = "Saved just now";
    renderYearlyList();
    renderDashboard();
  }

  function loadYearlyEntry(yearOf) {
    const entry = state.yearlyReviews.find((item) => String(item.yearOf) === String(yearOf)) || { yearOf };
    const form = $("#yearlyForm");
    ["yearOf", "achievements", "lessons", "growth", "grateful", "supportiveHabits", "leaveBehind", "nextTheme", "nextGoals"].forEach((key) => {
      form[key].value = entry[key] || (key === "yearOf" ? yearOf : "");
    });
    $("#yearlySaveStatus").textContent = "Auto-saved locally";
  }

  function renderYearlyList() {
    $("#yearlyList").innerHTML = state.yearlyReviews.length ? state.yearlyReviews.map((item) => `
      <article class="entry-card">
        <div class="entry-meta"><span>${escapeHTML(item.yearOf || currentYear())}</span><span>Yearly Review</span></div>
        <p><strong>Proudest achievements:</strong> ${escapeHTML(item.achievements || "No notes yet")}</p>
        <p><strong>Next year theme:</strong> ${escapeHTML(item.nextTheme || "No theme yet")}</p>
        <button class="btn small danger" type="button" data-action="delete-yearly" data-id="${item.id}">Delete</button>
      </article>
    `).join("") : emptyState("No yearly reviews saved yet.");
  }

  function newBrainEntry() {
    const entry = { id: uid("brain"), date: today(), title: "Untitled thoughts", tags: "", content: "" };
    state.brainDumps.unshift(entry);
    activeBrainId = entry.id;
    saveState("New brain dump created");
    renderBrainList();
    selectBrain(entry.id);
  }

  function renderBrainList() {
    const term = $("#brainSearch").value.toLowerCase();
    const date = $("#brainDateFilter").value;
    const items = state.brainDumps.filter((item) => {
      const text = `${item.title} ${item.tags} ${stripHTML(item.content)} ${item.date}`.toLowerCase();
      return text.includes(term) && (!date || item.date === date);
    });
    $("#brainList").innerHTML = items.length ? items.map((item) => `
      <article class="entry-card ${item.id === activeBrainId ? "active" : ""}" data-action="select-brain" data-id="${item.id}">
        <div class="entry-meta"><span>${formatDate(item.date)}</span><span>${escapeHTML(item.tags || "untagged")}</span></div>
        <strong>${escapeHTML(item.title || "Untitled thoughts")}</strong>
        <p>${escapeHTML(stripHTML(item.content).slice(0, 90))}</p>
        <button class="btn small danger" type="button" data-action="delete-brain" data-id="${item.id}">Delete</button>
      </article>
    `).join("") : emptyState("No brain dump entries found.");
  }

  function selectBrain(id) {
    const entry = state.brainDumps.find((item) => item.id === id);
    if (!entry) return;
    activeBrainId = id;
    $("#brainTitle").value = entry.title || "";
    $("#brainTags").value = entry.tags || "";
    $("#brainDate").value = entry.date || today();
    $("#brainEditor").innerHTML = entry.content || "";
    $("#brainSaveStatus").textContent = "Auto-saved locally";
    renderBrainList();
  }

  function saveBrainEditor() {
    const entry = state.brainDumps.find((item) => item.id === activeBrainId);
    if (!entry) return;
    entry.title = $("#brainTitle").value.trim() || "Untitled thoughts";
    entry.tags = $("#brainTags").value.trim();
    entry.date = $("#brainDate").value || today();
    entry.content = $("#brainEditor").innerHTML;
    saveState();
    $("#brainSaveStatus").textContent = "Saved just now";
    renderBrainList();
    renderDashboard();
  }

  function deleteBrain(id) {
    state.brainDumps = state.brainDumps.filter((item) => item.id !== id);
    activeBrainId = state.brainDumps[0]?.id || "";
    saveState("Brain dump deleted");
    renderBrainList();
    if (activeBrainId) selectBrain(activeBrainId);
    else {
      $("#brainTitle").value = "";
      $("#brainTags").value = "";
      $("#brainEditor").innerHTML = "";
    }
  }

  function renderVision() {
    $("#visionGrid").innerHTML = state.vision.length ? state.vision.map((item) => `
      <article class="vision-card image-card">
        ${item.image ? `<img class="card-image" src="${escapeAttr(item.image)}" alt="${escapeAttr(item.title || "Vision image")}">` : ""}
        <div class="entry-meta"><span>${escapeHTML(item.type)}</span></div>
        <h3>${escapeHTML(item.title)}</h3>
        <p>${escapeHTML(item.description)}</p>
        <div class="row-actions">
          <button class="btn small secondary" type="button" data-action="edit-vision" data-id="${item.id}">Edit</button>
          <button class="btn small danger" type="button" data-action="delete-vision" data-id="${item.id}">Delete</button>
        </div>
      </article>
    `).join("") : emptyState("No vision board cards yet.");
  }

  function renderWishlist() {
    const term = $("#wishlistSearch").value.toLowerCase();
    const items = state.wishlist.filter((item) => searchableText(item).toLowerCase().includes(term));
    const bought = state.wishlist.filter((item) => item.bought).length;
    const total = state.wishlist.reduce((sum, item) => sum + Number(item.price || 0), 0);
    const left = state.wishlist.filter((item) => !item.bought).reduce((sum, item) => sum + Number(item.price || 0), 0);

    $("#wishlistSummary").innerHTML = [
      statCard("Wishlist Items", state.wishlist.length, "Dream buys saved."),
      statCard("Bought", bought, "Items already purchased."),
      statCard("Still Planned", formatCurrency(left), "Amount left on the list."),
      statCard("Total Value", formatCurrency(total), "All wishlist items together.")
    ].join("");

    $("#wishlistGrid").innerHTML = items.length ? items.map((item) => `
      <article class="vision-card image-card ${item.bought ? "is-complete" : ""}">
        ${item.image ? `<img class="card-image" src="${escapeAttr(item.image)}" alt="${escapeAttr(item.title || "Wishlist image")}">` : `<div class="image-placeholder">Add a picture</div>`}
        <div class="entry-meta">
          <span>${escapeHTML(item.category || "Wishlist")}</span>
          <span>${formatCurrency(item.price || 0)}</span>
        </div>
        <h3>${escapeHTML(item.title || "Untitled wish")}</h3>
        <p>${escapeHTML(item.store || "No store yet")}${item.link ? ` · <a href="${escapeAttr(item.link)}" target="_blank" rel="noreferrer">Open link</a>` : ""}</p>
        <label class="checkline">
          <input type="checkbox" data-wishlist-bought data-id="${item.id}" ${item.bought ? "checked" : ""}>
          Bought
        </label>
        <div class="row-actions">
          <button class="btn small secondary" type="button" data-action="edit-wishlist" data-id="${item.id}">Edit</button>
          <button class="btn small danger" type="button" data-action="delete-wishlist" data-id="${item.id}">Delete</button>
        </div>
      </article>
    `).join("") : emptyState("No wishlist items yet. Add a picture, price and store for anything you want to buy.");
  }

  function addIncome(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    state.money.income.unshift({
      id: uid("income"),
      month: $("#moneyMonth").value || currentMonth(),
      source: data.source.trim(),
      amount: Number(data.amount || 0),
      date: data.date || today(),
      note: data.note.trim()
    });
    event.currentTarget.reset();
    event.currentTarget.date.value = today();
    saveState("Income added");
    renderMoney();
    renderDashboard();
  }

  function addExpense(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    state.money.expenses.unshift({
      id: uid("expense"),
      month: $("#moneyMonth").value || currentMonth(),
      name: data.name.trim(),
      category: data.category,
      amount: Number(data.amount || 0),
      date: data.date || today(),
      paid: false
    });
    event.currentTarget.reset();
    event.currentTarget.date.value = today();
    saveState("Expense added");
    renderMoney();
    renderDashboard();
  }

  function addSaving(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    state.money.savings.unshift({
      id: uid("saving"),
      month: $("#moneyMonth").value || currentMonth(),
      goal: data.goal.trim(),
      amount: Number(data.amount || 0),
      target: Number(data.target || 0),
      note: data.note.trim()
    });
    event.currentTarget.reset();
    saveState("Saving added");
    renderMoney();
    renderDashboard();
  }

  function renderMoney() {
    const month = $("#moneyMonth").value || currentMonth();
    const income = state.money.income.filter((item) => item.month === month);
    const expenses = state.money.expenses.filter((item) => item.month === month);
    const savings = state.money.savings.filter((item) => item.month === month);
    const totalIncome = sumMoney(income);
    const totalExpenses = sumMoney(expenses);
    const totalSavings = sumMoney(savings);
    const remaining = totalIncome - totalExpenses - totalSavings;

    $("#moneySummary").innerHTML = [
      statCard("Income", formatCurrency(totalIncome), formatMonth(month)),
      statCard("Expenses", formatCurrency(totalExpenses), `${expenses.filter((item) => item.paid).length} paid`),
      statCard("Savings", formatCurrency(totalSavings), "Moved into saving pots."),
      statCard("Left Over", formatCurrency(remaining), remaining >= 0 ? "Still available." : "Over your plan.")
    ].join("");

    $("#incomeList").innerHTML = income.length ? income.map((item) => `
      <article class="entry-card">
        <div class="entry-meta"><span>${formatDate(item.date)}</span><span>${formatCurrency(item.amount)}</span></div>
        <strong>${escapeHTML(item.source)}</strong>
        <p>${escapeHTML(item.note || "No note")}</p>
        <button class="btn small danger" type="button" data-action="delete-income" data-id="${item.id}">Delete</button>
      </article>
    `).join("") : emptyState("No income added for this month.");

    $("#expenseList").innerHTML = expenses.length ? expenses.map((item) => `
      <article class="entry-card ${item.paid ? "is-complete" : ""}">
        <div class="entry-meta"><span>${escapeHTML(item.category)}</span><span>${formatCurrency(item.amount)}</span><span>${formatDate(item.date)}</span></div>
        <strong>${escapeHTML(item.name)}</strong>
        <label class="checkline">
          <input type="checkbox" data-expense-paid data-id="${item.id}" ${item.paid ? "checked" : ""}>
          Paid
        </label>
        <button class="btn small danger" type="button" data-action="delete-expense" data-id="${item.id}">Delete</button>
      </article>
    `).join("") : emptyState("No expenses added for this month.");

    $("#savingList").innerHTML = savings.length ? savings.map((item) => {
      const progress = item.target ? Math.min(100, Math.round((Number(item.amount || 0) / Number(item.target || 1)) * 100)) : 0;
      return `
        <article class="entry-card">
          <div class="entry-meta"><span>${formatCurrency(item.amount)}</span>${item.target ? `<span>Target ${formatCurrency(item.target)}</span>` : ""}</div>
          <strong>${escapeHTML(item.goal)}</strong>
          ${item.target ? progressItem("Progress", progress, `${progress}% saved`) : ""}
          <p>${escapeHTML(item.note || "No note")}</p>
          <button class="btn small danger" type="button" data-action="delete-saving" data-id="${item.id}">Delete</button>
        </article>
      `;
    }).join("") : emptyState("No savings added for this month.");
  }

  function addSelfCare(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    state.selfCare.unshift({
      id: uid("care"),
      name: data.name.trim(),
      category: data.category,
      day: data.day,
      date: data.date || today(),
      notes: data.notes.trim(),
      checks: {}
    });
    event.currentTarget.reset();
    event.currentTarget.date.value = today();
    saveState("Self care ritual added");
    renderSelfCare();
    renderDashboard();
  }

  function renderSelfCare() {
    const doneToday = state.selfCare.filter((item) => item.checks?.[today()]).length;
    const progress = state.selfCare.length ? Math.round((doneToday / state.selfCare.length) * 100) : 0;
    $("#selfCareSummary").innerHTML = [
      statCard("Rituals", state.selfCare.length, "Self care plans saved."),
      statCard("Done Today", doneToday, "Checked off today."),
      statCard("Today Progress", `${progress}%`, "Small care still counts.")
    ].join("");

    $("#selfCareGrid").innerHTML = state.selfCare.length ? state.selfCare.map((item) => `
      <article class="entry-card selfcare-card ${item.checks?.[today()] ? "is-complete" : ""}">
        <div class="entry-meta"><span>${escapeHTML(item.category || "Self Care")}</span><span>${escapeHTML(item.day || "Any day")}</span>${item.date ? `<span>${formatDate(item.date)}</span>` : ""}</div>
        <label>Ritual
          <input type="text" data-selfcare-field="name" data-id="${item.id}" value="${escapeAttr(item.name)}">
        </label>
        <div class="form-grid two">
          <label>Category
            <select data-selfcare-field="category" data-id="${item.id}">
              ${["Beauty", "Hair", "Body", "Home", "Mind", "Faith", "Health"].map((cat) => `<option ${item.category === cat ? "selected" : ""}>${cat}</option>`).join("")}
            </select>
          </label>
          <label>Repeat day
            <select data-selfcare-field="day" data-id="${item.id}">
              ${["Any day", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => `<option ${item.day === day ? "selected" : ""}>${day}</option>`).join("")}
            </select>
          </label>
        </div>
        <label>Next date
          <input type="date" data-selfcare-field="date" data-id="${item.id}" value="${escapeAttr(item.date || "")}">
        </label>
        <label>Notes
          <textarea rows="3" data-selfcare-field="notes" data-id="${item.id}">${escapeHTML(item.notes || "")}</textarea>
        </label>
        <label class="checkline">
          <input type="checkbox" data-selfcare-check data-id="${item.id}" ${item.checks?.[today()] ? "checked" : ""}>
          Done today
        </label>
        <button class="btn small danger" type="button" data-action="delete-selfcare" data-id="${item.id}">Delete</button>
      </article>
    `).join("") : emptyState("No self care rituals yet.");
  }

  function renderSettings() {
    $("#settingsForm").name.value = state.settings.name || "";
    $("#settingsForm").dailyGoal.value = state.settings.dailyGoal || 3;
  }

  function saveSettings() {
    const data = Object.fromEntries(new FormData($("#settingsForm")).entries());
    state.settings.name = data.name.trim();
    state.settings.dailyGoal = Number(data.dailyGoal || 3);
    saveState();
    renderHeader();
    renderDashboard();
  }

  function openModal(type, id = "") {
    modalContext = { type, id };
    const item = getModalItem(type, id);
    const names = { achievement: "achievement", vision: "vision card", wishlist: "wishlist item" };
    $("#modalTitle").textContent = `${id ? "Edit" : "Add"} ${names[type] || "item"}`;
    $("#modalBody").innerHTML = type === "vision" ? visionFields(item) : type === "wishlist" ? wishlistFields(item) : achievementFields(item);
    $("#entryModal").showModal();
  }

  function closeModal() {
    $("#entryModal").close();
    modalContext = null;
  }

  async function submitModal(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    if (modalContext.type === "achievement") {
      const item = {
        id: modalContext.id || uid("ach"),
        date: data.date || today(),
        achievement: data.achievement.trim(),
        category: data.category,
        notes: data.notes.trim()
      };
      upsert("achievements", item);
      renderAchievements();
    }
    if (modalContext.type === "vision") {
      const existing = getModalItem("vision", modalContext.id);
      const item = {
        id: modalContext.id || uid("vision"),
        type: data.type,
        title: data.title.trim(),
        description: data.description.trim(),
        image: await resolveModalImage(existing.image)
      };
      upsert("vision", item);
      renderVision();
    }
    if (modalContext.type === "wishlist") {
      const existing = getModalItem("wishlist", modalContext.id);
      const item = {
        id: modalContext.id || uid("wish"),
        title: data.title.trim(),
        store: data.store.trim(),
        link: data.link.trim(),
        category: data.category,
        price: Number(data.price || 0),
        priority: data.priority,
        notes: data.notes.trim(),
        bought: data.bought === "on",
        image: await resolveModalImage(existing.image)
      };
      upsert("wishlist", item);
      renderWishlist();
    }
    saveState("Saved");
    closeModal();
    renderDashboard();
  }

  function achievementFields(item = {}) {
    return `
      <label>Date<input type="date" name="date" value="${escapeAttr(item.date || today())}"></label>
      <label>Achievement<input type="text" name="achievement" required value="${escapeAttr(item.achievement || "")}"></label>
      <label>Category
        <select name="category">
          ${["Academic", "Career", "Personal", "Faith", "Health"].map((cat) => `<option ${item.category === cat ? "selected" : ""}>${cat}</option>`).join("")}
        </select>
      </label>
      <label>Notes<textarea name="notes" rows="4">${escapeHTML(item.notes || "")}</textarea></label>
    `;
  }

  function visionFields(item = {}) {
    return `
      <label>Type
        <select name="type">
          ${["Dreams", "Life goals", "Motivational quotes", "Future plans"].map((type) => `<option ${item.type === type ? "selected" : ""}>${type}</option>`).join("")}
        </select>
      </label>
      <label>Title<input type="text" name="title" required value="${escapeAttr(item.title || "")}"></label>
      <label>Description<textarea name="description" rows="5">${escapeHTML(item.description || "")}</textarea></label>
      ${imageUploadFields(item)}
    `;
  }

  function wishlistFields(item = {}) {
    return `
      <label>Item name<input type="text" name="title" required value="${escapeAttr(item.title || "")}"></label>
      <div class="form-grid two">
        <label>Store or website
          <input type="text" name="store" value="${escapeAttr(item.store || "")}" placeholder="Where to buy it">
        </label>
        <label>Cost
          <input type="number" name="price" min="0" step="0.01" value="${escapeAttr(item.price || "")}" placeholder="0.00">
        </label>
      </div>
      <label>Link
        <input type="url" name="link" value="${escapeAttr(item.link || "")}" placeholder="https://...">
      </label>
      <div class="form-grid two">
        <label>Category
          <select name="category">
            ${["Beauty", "Clothes", "Home", "Books", "Tech", "Faith", "Wellness", "Other"].map((cat) => `<option ${item.category === cat ? "selected" : ""}>${cat}</option>`).join("")}
          </select>
        </label>
        <label>Priority
          <select name="priority">
            ${["Low", "Medium", "High", "Dream item"].map((priority) => `<option ${item.priority === priority ? "selected" : ""}>${priority}</option>`).join("")}
          </select>
        </label>
      </div>
      <label>Notes<textarea name="notes" rows="4">${escapeHTML(item.notes || "")}</textarea></label>
      <label class="checkline"><input type="checkbox" name="bought" ${item.bought ? "checked" : ""}> Already bought</label>
      ${imageUploadFields(item)}
    `;
  }

  function imageUploadFields(item = {}) {
    return `
      <label>Picture
        <input type="file" id="modalImageFile" accept="image/*">
      </label>
      <div class="image-preview" id="modalImagePreview">
        ${item.image ? `<img src="${escapeAttr(item.image)}" alt="Current saved picture">` : `<span>No picture selected yet</span>`}
      </div>
      ${item.image ? `<label class="checkline"><input type="checkbox" id="removeModalImage" name="removeImage"> Remove current picture</label>` : ""}
      <p class="save-note">Pictures are compressed and saved locally inside your JSON backup.</p>
    `;
  }

  function previewModalImage(event) {
    const input = event.target;
    if (!input.matches("#modalImageFile") || !input.files?.[0]) return;
    const preview = $("#modalImagePreview");
    const reader = new FileReader();
    reader.onload = () => {
      preview.innerHTML = `<img src="${escapeAttr(reader.result)}" alt="Selected picture preview">`;
    };
    reader.readAsDataURL(input.files[0]);
  }

  async function resolveModalImage(existingImage = "") {
    if ($("#removeModalImage")?.checked) return "";
    const file = $("#modalImageFile")?.files?.[0];
    if (!file) return existingImage || "";
    return resizeImage(file);
  }

  function resizeImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => resolve(reader.result);
        image.onload = () => {
          const maxSize = 920;
          const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          const ctx = canvas.getContext("2d");
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function getModalItem(type, id) {
    if (!id) return {};
    if (type === "vision") return state.vision.find((item) => item.id === id) || {};
    if (type === "wishlist") return state.wishlist.find((item) => item.id === id) || {};
    return state.achievements.find((item) => item.id === id) || {};
  }

  function upsert(collection, item) {
    const index = state[collection].findIndex((existing) => existing.id === item.id);
    if (index >= 0) state[collection][index] = item;
    else state[collection].unshift(item);
  }

  function deleteById(collection, id) {
    if (!confirm("Delete this item?")) return;
    state[collection] = state[collection].filter((item) => item.id !== id);
    saveState("Deleted");
    renderAll();
  }

  function deleteMoneyItem(collection, id) {
    if (!confirm("Delete this item?")) return;
    state.money[collection] = state.money[collection].filter((item) => item.id !== id);
    saveState("Deleted");
    renderMoney();
    renderDashboard();
  }

  function renderGlobalSearch() {
    const term = $("#globalSearch").value.trim().toLowerCase();
    const box = $("#searchResults");
    if (!term) {
      box.classList.remove("open");
      box.innerHTML = "";
      return;
    }
    const results = searchAll(term).slice(0, 12);
    box.innerHTML = results.length ? results.map((result) => `
      <article class="entry-card">
        <div class="entry-meta"><span>${result.type}</span><span>${result.date || "No date"}</span></div>
        <strong>${escapeHTML(result.title)}</strong>
        <p>${escapeHTML(result.text.slice(0, 120))}</p>
        <button class="btn small secondary" type="button" data-action="go-result" data-type="${result.tab}">Open</button>
      </article>
    `).join("") : emptyState("No matching entries found.");
    box.classList.add("open");
  }

  function searchAll(term) {
    const results = [];
    Object.values(state.dailyEntries).forEach((entry) => {
      const text = Object.values(entry).join(" ");
      if (text.toLowerCase().includes(term)) results.push({ type: "Daily Journal", tab: "daily", date: entry.date, title: "Daily entry", text });
    });
    state.gratitude.forEach((item) => {
      if (`${item.date} ${item.text}`.toLowerCase().includes(term)) results.push({ type: "Gratitude", tab: "gratitude", date: item.date, title: "Gratitude", text: item.text });
    });
    [...state.goals.short, ...state.goals.long].forEach((item) => {
      const text = Object.values(item).join(" ");
      if (text.toLowerCase().includes(term)) results.push({ type: "Goal", tab: "goals", date: item.deadline || item.targetDate, title: item.goal, text });
    });
    state.achievements.forEach((item) => {
      const text = Object.values(item).join(" ");
      if (text.toLowerCase().includes(term)) results.push({ type: "Achievement", tab: "achievements", date: item.date, title: item.achievement, text });
    });
    state.weeklyReviews.forEach((item) => {
      const text = Object.values(item).join(" ");
      if (text.toLowerCase().includes(term)) results.push({ type: "Weekly Review", tab: "weekly", date: item.weekOf, title: "Weekly review", text });
    });
    state.monthlyReviews.forEach((item) => {
      const text = Object.values(item).join(" ");
      if (text.toLowerCase().includes(term)) results.push({ type: "Monthly Review", tab: "monthly", date: formatMonth(item.monthOf), title: "Monthly review", text });
    });
    state.yearlyReviews.forEach((item) => {
      const text = Object.values(item).join(" ");
      if (text.toLowerCase().includes(term)) results.push({ type: "Yearly Review", tab: "yearly", date: item.yearOf, title: "Yearly review", text });
    });
    state.brainDumps.forEach((item) => {
      const text = `${item.title} ${item.tags} ${stripHTML(item.content)}`;
      if (text.toLowerCase().includes(term)) results.push({ type: "Brain Dump", tab: "brain", date: item.date, title: item.title, text });
    });
    state.vision.forEach((item) => {
      const text = searchableText(item);
      if (text.toLowerCase().includes(term)) results.push({ type: "Vision Board", tab: "vision", date: "", title: item.title, text });
    });
    state.wishlist.forEach((item) => {
      const text = searchableText(item);
      if (text.toLowerCase().includes(term)) results.push({ type: "Wishlist", tab: "wishlist", date: item.bought ? "Bought" : "Planned", title: item.title, text });
    });
    [...state.money.income, ...state.money.expenses, ...state.money.savings].forEach((item) => {
      const text = searchableText(item);
      if (text.toLowerCase().includes(term)) results.push({ type: "Money", tab: "money", date: item.month, title: item.source || item.name || item.goal, text });
    });
    state.selfCare.forEach((item) => {
      const text = searchableText(item);
      if (text.toLowerCase().includes(term)) results.push({ type: "Self Care", tab: "selfcare", date: item.date, title: item.name, text });
    });
    return results;
  }

  function computeStats() {
    const dailyCount = Object.keys(state.dailyEntries).length;
    const brainCount = state.brainDumps.length;
    const reviewCount = state.weeklyReviews.length + state.monthlyReviews.length + state.yearlyReviews.length;
    const thisWeek = weekDates(today());
    const habitsCompleted = state.habits.reduce((total, habit) => total + thisWeek.filter((date) => habit.checks[date]).length, 0);
    const todayHabitChecks = state.habits.filter((habit) => habit.checks[today()]).length;
    const allGoals = [...state.goals.short, ...state.goals.long];
    const goalRate = allGoals.length ? Math.round(allGoals.reduce((total, goal) => total + Number(goal.progress || 0), 0) / allGoals.length) : 0;
    const moneyMonth = $("#moneyMonth")?.value || currentMonth();
    const monthlySavings = sumMoney(state.money.savings.filter((item) => item.month === moneyMonth));
    const wishlistTotal = state.wishlist.length;
    const wishlistBought = state.wishlist.filter((item) => item.bought).length;
    const selfCareTotal = state.selfCare.length;
    const selfCareDone = state.selfCare.filter((item) => item.checks?.[today()]).length;
    return {
      totalJournalEntries: dailyCount + reviewCount + brainCount,
      gratitudeEntries: state.gratitude.length,
      habitsCompleted,
      goalRate,
      achievementCount: state.achievements.length,
      monthlySavings,
      wishlistTotal,
      wishlistBought,
      selfCareTotal,
      selfCareDone,
      selfCareProgress: selfCareTotal ? Math.round((selfCareDone / selfCareTotal) * 100) : 0,
      streak: journalStreak(),
      todayJournalProgress: dailyProgress(state.dailyEntries[today()]),
      todayHabitProgress: state.habits.length ? Math.round((todayHabitChecks / state.habits.length) * 100) : 0
    };
  }

  function dailyProgress(entry) {
    if (!entry) return 0;
    const fields = ["morningGrateful", "lookingForward", "priorities", "intention", "helpWith", "achievement", "bestMoment", "learned", "improve", "reflection"];
    const filled = fields.filter((field) => String(entry[field] || "").trim()).length;
    return Math.round((filled / fields.length) * 100);
  }

  function journalStreak() {
    let streak = 0;
    let cursor = new Date(`${today()}T12:00:00`);
    while (true) {
      const iso = cursor.toISOString().slice(0, 10);
      if (!state.dailyEntries[iso]) break;
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function habitStreak(habit) {
    let streak = 0;
    let cursor = new Date(`${today()}T12:00:00`);
    while (habit.checks[cursor.toISOString().slice(0, 10)]) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function habitCompletionRate(habit) {
    const dates = lastNDates(30);
    const completed = dates.filter((date) => habit.checks[date]).length;
    return Math.round((completed / dates.length) * 100);
  }

  function renderCharts(stats) {
    const reviewCount = state.weeklyReviews.length + state.monthlyReviews.length + state.yearlyReviews.length;
    drawChart("entriesChart", "bar", ["Daily", "Gratitude", "Reviews", "Brain", "Wins", "Wishes"], [Object.keys(state.dailyEntries).length, stats.gratitudeEntries, reviewCount, state.brainDumps.length, stats.achievementCount, stats.wishlistTotal]);
    drawChart("habitsChart", "doughnut", ["Done today", "Remaining"], [state.habits.filter((habit) => habit.checks[today()]).length, Math.max(0, state.habits.length - state.habits.filter((habit) => habit.checks[today()]).length)]);
  }

  function drawChart(id, type, labels, data) {
    const canvas = $(`#${id}`);
    if (!canvas) return;
    if (window.Chart) {
      charts[id]?.destroy?.();
      charts[id] = new Chart(canvas, {
        type,
        data: {
          labels,
          datasets: [{
            data,
            backgroundColor: ["#d9aaa4", "#b7955b", "#a9b59a", "#e8d5bf"],
            borderWidth: 0,
            borderRadius: 12
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: type !== "bar" } },
          scales: type === "bar" ? { y: { beginAtZero: true, ticks: { precision: 0 } } } : {}
        }
      });
    } else {
      drawFallbackChart(canvas, type, labels, data);
    }
  }

  function drawFallbackChart(canvas, type, labels, data) {
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(320, rect.width || 420);
    const height = 260;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const colors = ["#d9aaa4", "#b7955b", "#a9b59a", "#e8d5bf"];

    if (type === "doughnut") {
      const total = data.reduce((a, b) => a + b, 0) || 1;
      let start = -Math.PI / 2;
      data.forEach((value, index) => {
        const slice = (value / total) * Math.PI * 2;
        ctx.fillStyle = colors[index % colors.length];
        ctx.beginPath();
        ctx.moveTo(width / 2, height / 2);
        ctx.arc(width / 2, height / 2, 90, start, start + slice);
        ctx.closePath();
        ctx.fill();
        start += slice;
      });
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--surface-solid").trim();
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, 48, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const max = Math.max(1, ...data);
    const barW = (width - 70) / data.length - 14;
    data.forEach((value, index) => {
      const barH = (value / max) * 170;
      const x = 42 + index * (barW + 14);
      const y = 205 - barH;
      ctx.fillStyle = colors[index % colors.length];
      roundRect(ctx, x, y, barW, barH, 10);
      ctx.fill();
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--muted").trim();
      ctx.font = "12px sans-serif";
      ctx.fillText(labels[index], x, 232);
    });
  }

  function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `soft-bloom-journal-${today()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("JSON exported");
  }

  function importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        state = normalize(JSON.parse(reader.result));
        saveState("Journal imported");
        applyTheme();
        renderAll();
      } catch (error) {
        showToast("Could not import that JSON");
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  }

  function resetData() {
    if (!confirm("Reset all local journal data?")) return;
    state = defaultState();
    activeBrainId = state.brainDumps[0]?.id || "";
    saveState("Journal reset");
    applyTheme();
    renderAll();
    switchTab("dashboard");
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.settings.darkMode ? "dark" : "light";
    document.querySelector("meta[name='theme-color']").setAttribute("content", state.settings.darkMode ? "#1d1815" : "#f7efe5");
  }

  function openMobileNav() {
    $(".sidebar").classList.add("open");
    $("#mobileNavBackdrop").classList.add("open");
  }

  function closeMobileNav() {
    $(".sidebar").classList.remove("open");
    $("#mobileNavBackdrop").classList.remove("open");
  }

  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  function emptyState(text) {
    return `<div class="entry-card"><p>${text}</p></div>`;
  }

  function formatDate(date) {
    if (!date) return "No date";
    return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: "GBP", maximumFractionDigits: 2 }).format(Number(value || 0));
  }

  function sumMoney(items) {
    return items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  }

  function formatMonth(month) {
    if (!month) return "No month";
    return new Date(`${month}-01T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }

  function weekStart(date) {
    const current = new Date(`${date}T12:00:00`);
    const day = current.getDay() || 7;
    current.setDate(current.getDate() - day + 1);
    return current.toISOString().slice(0, 10);
  }

  function weekDates(date) {
    const start = new Date(`${weekStart(date)}T12:00:00`);
    return Array.from({ length: 7 }, (_, index) => {
      const copy = new Date(start);
      copy.setDate(start.getDate() + index);
      return copy.toISOString().slice(0, 10);
    });
  }

  function lastNDates(count) {
    const base = new Date(`${today()}T12:00:00`);
    return Array.from({ length: count }, (_, index) => {
      const copy = new Date(base);
      copy.setDate(base.getDate() - index);
      return copy.toISOString().slice(0, 10);
    });
  }

  function debounce(fn, delay) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  function stripHTML(html) {
    const div = document.createElement("div");
    div.innerHTML = html || "";
    return div.textContent || "";
  }

  function searchableText(item) {
    return Object.entries(item)
      .filter(([key]) => !["image", "checks"].includes(key))
      .map(([, value]) => typeof value === "object" ? "" : value)
      .join(" ");
  }

  function escapeAttr(value) {
    return escapeHTML(value).replace(/"/g, "&quot;");
  }

  init();
})();
