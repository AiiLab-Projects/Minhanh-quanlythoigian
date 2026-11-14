const STORAGE_KEY = "cham-lai-data-v1";
const DEFAULT_GOAL = 120;
const DEFAULT_TIMER_SECONDS = 25 * 60;
const DEFAULT_REMINDER_INTERVAL_MINUTES = 60;
const REMINDER_INTERVAL_OPTIONS = [15, 30, 60, 120, 240];
const TASK_STATUS_LABELS = {
  "not-started": "Chưa thực hiện",
  "in-progress": "Đang thực hiện",
  complete: "Xong",
};
const DEFAULT_TASKS = [
  { id: "math-homework", title: "Học Toán", description: "Làm bài tập trang 25.", status: "not-started" },
  { id: "literature", title: "Học Văn", description: "Soạn bài Ngữ văn.", status: "not-started" },
  { id: "english-vocabulary", title: "Học tiếng Anh", description: "Học 20 từ vựng.", status: "not-started" },
  { id: "tidy-room", title: "Dọn phòng", description: "Sắp xếp bàn học.", status: "not-started" },
  { id: "exercise", title: "Tập thể dục", description: "Chạy bộ 15 phút.", status: "not-started" },
  { id: "reading", title: "Đọc sách", description: "Đọc 10 trang sách.", status: "not-started" },
  { id: "homework", title: "Làm bài tập về nhà", description: "", status: "not-started" },
];

const $ = (selector) => document.querySelector(selector);
const todayKey = getDateKey(new Date());
let timerSeconds = DEFAULT_TIMER_SECONDS;
let timerInterval = null;
let toastTimeout = null;
let reminderTimeout = null;

function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    const goal = Number(saved.goal);
    const reminderIntervalMinutes = Number(saved.reminderIntervalMinutes);
    const tasks = Array.isArray(saved.tasks)
      ? saved.tasks
        .filter((task) => task && typeof task.id === "string" && typeof task.title === "string")
        .map((task) => ({
          id: task.id,
          title: task.title,
          description: typeof task.description === "string" ? task.description : "",
          status: Object.prototype.hasOwnProperty.call(TASK_STATUS_LABELS, task.status)
            ? task.status
            : task.completed === true ? "complete" : "not-started",
          reminderAt: Number.isFinite(task.reminderAt) ? task.reminderAt : null,
        }))
      : DEFAULT_TASKS.map((task) => ({ ...task }));
    return {
      goal: Number.isFinite(goal) && goal >= 15 && goal <= 1440 ? goal : DEFAULT_GOAL,
      reminderIntervalMinutes: REMINDER_INTERVAL_OPTIONS.includes(reminderIntervalMinutes)
        ? reminderIntervalMinutes
        : DEFAULT_REMINDER_INTERVAL_MINUTES,
      records: saved.records && typeof saved.records === "object" ? saved.records : {},
      tasks,
    };
  } catch (error) {
    console.error("Không thể đọc dữ liệu đã lưu:", error);
    return {
      goal: DEFAULT_GOAL,
      reminderIntervalMinutes: DEFAULT_REMINDER_INTERVAL_MINUTES,
      records: {},
      tasks: DEFAULT_TASKS.map((task) => ({ ...task })),
    };
  }
}

let data = loadData();

function getReminderIntervalMs() {
  return data.reminderIntervalMinutes * 60 * 1000;
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error("Không thể lưu dữ liệu:", error);
    showToast("Không thể lưu dữ liệu trên thiết bị này.");
    return false;
  }
}

function getTodayEntries() {
  const entries = data.records[todayKey];
  return Array.isArray(entries) ? entries : [];
}

function renderToday() {
  const entries = getTodayEntries();
  const list = $("#entry-list");
  list.replaceChildren();
  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Chưa có ghi nhận nào hôm nay. Bắt đầu từ lần sử dụng tiếp theo nhé.";
    list.append(empty);
    return;
  }

  entries.slice().reverse().forEach((entry) => {
    const row = document.createElement("div");
    row.className = "entry-row";
    const main = document.createElement("span");
    main.className = "entry-main";
    const dot = document.createElement("span");
    dot.className = "app-dot";
    const name = document.createElement("span");
    name.textContent = entry.platform;
    main.append(dot, name);

    const details = document.createElement("span");
    details.className = "entry-time";
    details.append(document.createTextNode(`${entry.minutes} phút`));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-entry";
    remove.setAttribute("aria-label", `Xóa ghi nhận ${entry.platform}, ${entry.minutes} phút`);
    remove.textContent = "×";
    remove.addEventListener("click", () => removeEntry(entry.id));
    details.append(remove);
    row.append(main, details);
    list.append(row);
  });
}

function renderTasks() {
  const list = $("#task-list-items");
  list.replaceChildren();
  data.tasks.forEach((task) => {
    const item = document.createElement("li");
    item.className = "task-item";
    const content = document.createElement("div");
    content.className = "task-content";
    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;
    content.append(title);
    if (task.description) {
      const description = document.createElement("span");
      description.className = "task-description";
      description.textContent = task.description;
      content.append(description);
    }
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-task";
    remove.setAttribute("aria-label", `Xóa công việc ${task.title}`);
    remove.title = "Xóa công việc";
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6m5 5v5m4-5v5");
    icon.append(path);
    remove.append(icon);
    remove.addEventListener("click", () => removeTask(task.id));
    item.append(content, remove);
    list.append(item);
  });
}

function removeTask(id) {
  const taskIndex = data.tasks.findIndex((task) => task.id === id);
  if (taskIndex === -1) {
    console.error("Không tìm thấy công việc cần xóa.");
    showToast("Không thể xóa công việc.");
    return;
  }
  data.tasks.splice(taskIndex, 1);
  saveData();
  renderTasks();
  renderConditions();
  renderStatus();
  renderLoop();
  scheduleTaskReminders();
  showToast("Đã xóa công việc.");
}

function renderConditions() {
  const body = $("#conditions-body");
  body.replaceChildren();
  data.tasks.forEach((task) => {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    nameCell.textContent = task.title;

    const statusCell = document.createElement("td");
    const status = document.createElement("select");
    status.className = "condition-select";
    status.dataset.taskId = task.id;
    status.setAttribute("aria-label", `Trạng thái ${task.title}`);
    Object.entries(TASK_STATUS_LABELS).forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      option.selected = task.status === value;
      status.append(option);
    });
    statusCell.append(status);

    const actionCell = document.createElement("td");
    actionCell.className = "condition-action";
    actionCell.textContent = task.status === "complete" ? "" : "Tiếp tục làm";
    row.append(nameCell, statusCell, actionCell);
    body.append(row);
  });
}

function renderStatus() {
  const completedTasks = data.tasks.filter((task) => task.status === "complete").length;
  $("#completed-task-count").textContent = String(completedTasks);
  $("#incomplete-task-count").textContent = String(data.tasks.length - completedTasks);

  const list = $("#status-list");
  list.replaceChildren();
  if (!data.tasks.length) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "Chưa có công việc nào trong danh sách.";
    list.append(empty);
    return;
  }

  data.tasks.forEach((task) => {
    const row = document.createElement("li");
    row.className = "status-row";
    const title = document.createElement("span");
    title.className = "status-task";
    title.textContent = task.title;
    const badge = document.createElement("span");
    badge.className = `status-badge ${task.status}`;
    badge.textContent = TASK_STATUS_LABELS[task.status];
    row.append(title, badge);
    list.append(row);
  });
}

function renderLoop() {
  $("#reminder-interval").value = String(data.reminderIntervalMinutes);
  const list = $("#loop-task-list");
  list.replaceChildren();
  const incompleteTasks = data.tasks.filter((task) => task.status !== "complete");
  if (!incompleteTasks.length) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "Không có công việc chưa xong để nhắc.";
    list.append(empty);
    return;
  }

  incompleteTasks.forEach((task) => {
    const row = document.createElement("li");
    row.className = "loop-row";
    const title = document.createElement("span");
    title.className = "status-task";
    title.textContent = task.title;
    const reminder = document.createElement("span");
    reminder.className = "loop-reminder";
    reminder.textContent = `Nhắc lại lúc ${new Intl.DateTimeFormat("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(task.reminderAt))}`;
    row.append(title, reminder);
    list.append(row);
  });
}

function initializeTaskReminders() {
  const now = Date.now();
  let changed = false;
  data.tasks.forEach((task) => {
    if (task.status === "complete") {
      if (task.reminderAt !== null) {
        task.reminderAt = null;
        changed = true;
      }
    } else if (task.reminderAt === null) {
      task.reminderAt = now + getReminderIntervalMs();
      changed = true;
    }
  });
  if (changed) saveData();
}

function isAppInUse() {
  return document.visibilityState === "visible" && document.hasFocus();
}

function scheduleTaskReminders() {
  window.clearTimeout(reminderTimeout);
  const incompleteTasks = data.tasks.filter((task) => task.status !== "complete");
  if (!incompleteTasks.length) return;

  const now = Date.now();
  const dueTasks = incompleteTasks.filter((task) => task.reminderAt <= now);
  if (dueTasks.length && !isAppInUse()) return;
  if (dueTasks.length) {
    dueTasks.forEach((task) => {
      task.reminderAt = now + getReminderIntervalMs();
    });
    const saved = saveData();
    renderLoop();
    if (saved) {
      const taskNames = dueTasks.length <= 2
        ? dueTasks.map((task) => task.title).join(" và ")
        : `${dueTasks.length} công việc`;
      showToast(`Nhắc nhở: ${taskNames} vẫn chưa xong.`);
    }
  }

  const nextReminderAt = Math.min(...incompleteTasks.map((task) => task.reminderAt));
  reminderTimeout = window.setTimeout(
    scheduleTaskReminders,
    Math.max(nextReminderAt - Date.now(), 0),
  );
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 2600);
}

function removeEntry(id) {
  data.records[todayKey] = getTodayEntries().filter((entry) => entry.id !== id);
  saveData();
  renderToday();
  showToast("Đã xóa ghi nhận.");
}

function formatTimer(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function renderTimer() {
  $("#timer").textContent = formatTimer(timerSeconds);
}

function stopTimer(completed = false) {
  window.clearInterval(timerInterval);
  timerInterval = null;
  $("#timer-toggle").innerHTML = 'Bắt đầu tập trung <span aria-hidden="true">→</span>';
  if (completed) {
    $("#timer-note").textContent = "Bạn đã hoàn thành một phiên tập trung. Làm tốt lắm!";
    showToast("Tuyệt vời! Bạn vừa hoàn thành một phiên tập trung.");
  }
}

$("#today-label").textContent = new Intl.DateTimeFormat("vi-VN", {
  weekday: "long", day: "numeric", month: "long",
}).format(new Date());

$("#usage-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const minutes = Number($("#minutes").value);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    showToast("Vui lòng nhập số phút từ 1 đến 1440.");
    return;
  }
  const entries = getTodayEntries();
  entries.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    platform: $("#platform").value,
    minutes,
  });
  data.records[todayKey] = entries;
  saveData();
  renderToday();
  $("#minutes").value = "";
  showToast("Đã thêm thời gian sử dụng.");
});

$("#task-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = $("#task-title").value.trim();
  if (!title) {
    showToast("Vui lòng nhập tên công việc.");
    return;
  }
  data.tasks.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    description: $("#task-description").value.trim(),
    status: "not-started",
    reminderAt: Date.now() + getReminderIntervalMs(),
  });
  saveData();
  renderTasks();
  renderConditions();
  renderStatus();
  renderLoop();
  scheduleTaskReminders();
  $("#task-form").reset();
  showToast("Đã thêm công việc vào danh sách.");
});

$("#conditions-body").addEventListener("change", (event) => {
  if (!(event.target instanceof HTMLSelectElement)) return;
  const task = data.tasks.find((item) => item.id === event.target.dataset.taskId);
  if (!task) {
    console.error("Không tìm thấy công việc cần cập nhật trạng thái.");
    showToast("Không thể cập nhật trạng thái công việc.");
    return;
  }
  if (!Object.prototype.hasOwnProperty.call(TASK_STATUS_LABELS, event.target.value)) {
    showToast("Trạng thái công việc không hợp lệ.");
    return;
  }
  task.status = event.target.value;
  task.reminderAt = task.status === "complete" ? null : Date.now() + getReminderIntervalMs();
  saveData();
  renderConditions();
  renderStatus();
  renderLoop();
  scheduleTaskReminders();
});

$("#reminder-interval").addEventListener("change", (event) => {
  const intervalMinutes = Number(event.target.value);
  if (!REMINDER_INTERVAL_OPTIONS.includes(intervalMinutes)) {
    showToast("Khoảng thời gian nhắc không hợp lệ.");
    renderLoop();
    return;
  }
  if (intervalMinutes === data.reminderIntervalMinutes) return;

  const previousInterval = data.reminderIntervalMinutes;
  const previousReminderTimes = data.tasks.map((task) => task.reminderAt);
  data.reminderIntervalMinutes = intervalMinutes;
  const nextReminderAt = Date.now() + getReminderIntervalMs();
  data.tasks.forEach((task) => {
    if (task.status !== "complete") task.reminderAt = nextReminderAt;
  });
  if (!saveData()) {
    data.reminderIntervalMinutes = previousInterval;
    data.tasks.forEach((task, index) => {
      task.reminderAt = previousReminderTimes[index];
    });
    renderLoop();
    scheduleTaskReminders();
    return;
  }
  renderLoop();
  scheduleTaskReminders();
  showToast("Đã cập nhật thời gian nhắc.");
});

$("#timer-toggle").addEventListener("click", () => {
  if (timerInterval) {
    stopTimer();
    $("#timer-note").textContent = "Đã tạm dừng. Bạn có thể tiếp tục bất cứ lúc nào.";
    return;
  }
  if (timerSeconds === 0) timerSeconds = DEFAULT_TIMER_SECONDS;
  $("#timer-note").textContent = "Tập trung vào việc của bạn, điện thoại có thể chờ.";
  $("#timer-toggle").innerHTML = 'Tạm dừng <span aria-hidden="true">Ⅱ</span>';
  timerInterval = window.setInterval(() => {
    timerSeconds -= 1;
    renderTimer();
    if (timerSeconds <= 0) stopTimer(true);
  }, 1000);
});
$("#timer-reset").addEventListener("click", () => {
  stopTimer();
  timerSeconds = DEFAULT_TIMER_SECONDS;
  renderTimer();
  $("#timer-note").textContent = "Một phiên ngắn — một bước tiến dài.";
});

initializeTaskReminders();
renderToday();
renderTasks();
renderConditions();
renderStatus();
renderLoop();
renderTimer();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") scheduleTaskReminders();
});
window.addEventListener("focus", scheduleTaskReminders);
scheduleTaskReminders();

const appViews = document.querySelectorAll(".app-view");
const viewLinks = document.querySelectorAll(".navigation .nav-link");

function showActiveView() {
  const requestedView = window.location.hash.slice(1);
  const activeView = Array.from(appViews).find((view) => view.dataset.view === requestedView) || appViews[0];
  appViews.forEach((view) => {
    view.hidden = view !== activeView;
  });
  viewLinks.forEach((link) => {
    const isActive = link.hash === `#${activeView.dataset.view}`;
    link.classList.toggle("active", isActive);
    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

window.addEventListener("hashchange", showActiveView);
showActiveView();
