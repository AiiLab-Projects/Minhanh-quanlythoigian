const STORAGE_KEY = "cham-lai-data-v1";
const STATUS_LABELS = {
  "not-started": "Chưa thực hiện",
  "in-progress": "Đang thực hiện",
  complete: "Xong",
};
const DEFAULT_TASKS = [
  { id: "math-homework", title: "Học Toán", startTime: "", endTime: "", status: "not-started" },
  { id: "literature", title: "Học Văn", startTime: "", endTime: "", status: "not-started" },
  { id: "english-vocabulary", title: "Học tiếng Anh", startTime: "", endTime: "", status: "not-started" },
  { id: "tidy-room", title: "Dọn phòng", startTime: "", endTime: "", status: "not-started" },
  { id: "exercise", title: "Tập thể dục", startTime: "", endTime: "", status: "not-started" },
  { id: "reading", title: "Đọc sách", startTime: "", endTime: "", status: "not-started" },
  { id: "homework", title: "Làm bài tập về nhà", startTime: "", endTime: "", status: "not-started" },
];

const $ = (selector) => document.querySelector(selector);
const todayKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(new Date().getDate()).padStart(2, "0")}`;

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    if (!Array.isArray(saved.tasks)) {
      return DEFAULT_TASKS.map((task) => ({ ...task }));
    }
    return saved.tasks
      .filter((task) => task && typeof task.id === "string" && typeof task.title === "string")
      .map((task) => ({
        id: task.id,
        title: task.title,
        startTime: /^\d{2}:\d{2}$/.test(task.startTime) ? task.startTime : "",
        endTime: /^\d{2}:\d{2}$/.test(task.endTime) ? task.endTime : "",
        status: Object.prototype.hasOwnProperty.call(STATUS_LABELS, task.status)
          ? task.status
          : "not-started",
      }));
  } catch (error) {
    console.error("Không thể đọc dữ liệu công việc:", error);
    return DEFAULT_TASKS.map((task) => ({ ...task }));
  }
}

let tasks = loadTasks();

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ tasks }));
  } catch (error) {
    console.error("Không thể lưu dữ liệu công việc:", error);
  }
}

function getOrderedTasks() {
  return tasks
    .map((task, originalIndex) => ({ task, originalIndex }))
    .sort((left, right) => {
      const leftTime = left.task.startTime || "";
      const rightTime = right.task.startTime || "";
      if (leftTime && rightTime) {
        const result = leftTime.localeCompare(rightTime);
        return result !== 0 ? result : left.originalIndex - right.originalIndex;
      }
      if (leftTime) return -1;
      if (rightTime) return 1;
      return left.originalIndex - right.originalIndex;
    })
    .map(({ task }) => task);
}

function taskTime(task) {
  if (task.startTime && task.endTime) return `${task.startTime} — ${task.endTime}`;
  if (task.startTime) return `Từ ${task.startTime}`;
  if (task.endTime) return `Đến ${task.endTime}`;
  return "";
}

function renderTasks() {
  const list = $("#task-list-items");
  if (!list) return;
  list.replaceChildren();
  if (!tasks.length) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "Chưa có công việc nào trong danh sách.";
    list.append(empty);
  }

  tasks.forEach((task) => {
    const item = document.createElement("li");
    item.className = "task-item";
    const content = document.createElement("div");
    content.className = "task-content";
    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;
    content.append(title);
    const time = taskTime(task);
    if (time) {
      const timeElement = document.createElement("span");
      timeElement.className = "task-time";
      timeElement.textContent = time;
      content.append(timeElement);
    }
    const status = document.createElement("select");
    status.className = "task-status-select";
    status.dataset.taskId = task.id;
    status.setAttribute("aria-label", `Trạng thái ${task.title}`);
    Object.entries(STATUS_LABELS).forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      option.selected = task.status === value;
      status.append(option);
    });
    content.append(status);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-task";
    remove.setAttribute("aria-label", `Xóa công việc ${task.title}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => removeTask(task.id));
    item.append(content, remove);
    list.append(item);
  });
}

function removeTask(id) {
  tasks = tasks.filter((task) => task.id !== id);
  saveTasks();
  renderAll();
}

function renderOverview() {
  const taskGrid = $("#overview-task-list");
  const orderList = $("#overview-block-list");
  const statusList = $("#overview-status-list");
  const resultSummary = $("#overview-result-summary");
  const resultList = $("#overview-result-list");
  if (!taskGrid || !orderList || !statusList || !resultSummary || !resultList) return;

  taskGrid.replaceChildren();
  tasks.forEach((task) => {
    const item = document.createElement("div");
    item.className = "overview-task";
    const title = document.createElement("strong");
    title.textContent = task.title;
    item.append(title);
    const time = taskTime(task);
    if (time) {
      const timeElement = document.createElement("span");
      timeElement.className = "overview-task-time";
      timeElement.textContent = time;
      item.append(timeElement);
    }
    taskGrid.append(item);
  });
  if (!tasks.length) taskGrid.append(emptyOverview("Chưa có công việc trong danh sách"));

  orderList.replaceChildren();
  getOrderedTasks().forEach((task, index) => {
    const item = document.createElement("div");
    item.className = "overview-block";
    const number = document.createElement("span");
    number.className = "overview-block-index";
    number.textContent = String(index + 1).padStart(2, "0");
    const title = document.createElement("strong");
    title.textContent = task.title;
    const time = document.createElement("span");
    time.textContent = taskTime(task) || "Chưa chọn giờ";
    item.append(number, title, time);
    orderList.append(item);
  });
  if (!tasks.length) orderList.append(emptyOverview("Chưa có công việc để sắp xếp"));

  statusList.replaceChildren();
  getOrderedTasks().forEach((task) => {
    const item = document.createElement("div");
    item.className = "overview-status";
    const title = document.createElement("strong");
    title.textContent = task.title;
    const status = document.createElement("span");
    status.className = `overview-status-badge ${task.status}`;
    status.textContent = STATUS_LABELS[task.status];
    item.append(title, status);
    statusList.append(item);
  });
  if (!tasks.length) statusList.append(emptyOverview("Chưa có công việc để theo dõi"));

  const completed = tasks.filter((task) => task.status === "complete").length;
  resultSummary.replaceChildren();
  const completedResult = document.createElement("strong");
  completedResult.className = "overview-result-completed";
  completedResult.textContent = `Đã xong: ${completed}`;
  const incompleteResult = document.createElement("strong");
  incompleteResult.className = "overview-result-incomplete";
  incompleteResult.textContent = `Chưa xong: ${tasks.length - completed}`;
  resultSummary.append(completedResult, incompleteResult);

  resultList.replaceChildren();
  getOrderedTasks().forEach((task) => {
    const item = document.createElement("div");
    item.className = `overview-result ${task.status === "complete" ? "complete" : "incomplete"}`;
    const title = document.createElement("strong");
    title.textContent = task.title;
    const result = document.createElement("span");
    result.textContent = task.status === "complete" ? "Hoàn thành" : "Chưa hoàn thành";
    item.append(title, result);
    resultList.append(item);
  });
  if (!tasks.length) resultList.append(emptyOverview("Chưa có kết quả"));
}

function emptyOverview(text) {
  const empty = document.createElement("div");
  empty.className = "overview-empty";
  empty.textContent = text;
  return empty;
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildOverviewSvg() {
  const width = 1180;
  const height = 760;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial,sans-serif">`,
    `<rect width="${width}" height="${height}" fill="#ffffff"/>`,
    `<text x="40" y="42" font-size="12" font-weight="700" fill="#91a598" letter-spacing="1.5">LƯU ĐỒ CỤ THỂ — CHẬMLẠI</text>`,
  ];
  const stageData = [
    [40, 250, "Ghi các việc cụ thể", "01"],
    [310, 220, "Sắp xếp công việc từ đầu đến cuối", "02"],
    [550, 250, "Tên công việc và trạng thái", "03"],
    [820, 320, "Kết quả", "04"],
  ];
  stageData.forEach(([x, w, title, number]) => {
    parts.push(
      `<rect x="${x}" y="78" width="${w}" height="540" rx="14" fill="#fcfdfb" stroke="#e8ece6"/>`,
      `<rect x="${x + 18}" y="96" width="34" height="34" rx="9" fill="#edf4ef"/>`,
      `<text x="${x + 35}" y="118" text-anchor="middle" font-size="9" font-weight="700" fill="#66866e">${number}</text>`,
      `<text x="${x + 18}" y="151" font-size="12" font-weight="700" fill="#414b45">${escapeXml(title)}</text>`,
    );
  });

  tasks.forEach((task, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = 58 + column * 112;
    const y = 168 + row * 82;
    parts.push(
      `<rect x="${x}" y="${y}" width="104" height="68" rx="8" fill="#ffffff" stroke="#edf0ea"/>`,
      `<text x="${x + 8}" y="${y + 25}" font-size="8.5" font-weight="700" fill="#515a54">${escapeXml(task.title.slice(0, 14))}</text>`,
    );
    const time = taskTime(task);
    if (time) parts.push(`<text x="${x + 8}" y="${y + 48}" font-size="7.5" fill="#66866e">${escapeXml(time)}</text>`);
  });

  getOrderedTasks().forEach((task, index) => {
    const y = 168 + index * 92;
    parts.push(
      `<circle cx="334" cy="${y + 28}" r="14" fill="#f1f4ed"/>`,
      `<text x="334" y="${y + 32}" text-anchor="middle" font-size="8" font-weight="700" fill="#7a897d">${String(index + 1).padStart(2, "0")}</text>`,
      `<rect x="356" y="${y}" width="158" height="56" rx="8" fill="#ffffff" stroke="#edf0ea"/>`,
      `<text x="368" y="${y + 23}" font-size="8.5" font-weight="700" fill="#515a54">${escapeXml(task.title.slice(0, 18))}</text>`,
      `<text x="368" y="${y + 43}" font-size="7.5" fill="#66866e">${escapeXml(taskTime(task) || "Chưa chọn giờ")}</text>`,
    );
  });

  getOrderedTasks().forEach((task, index) => {
    const y = 168 + index * 92;
    const status = STATUS_LABELS[task.status];
    parts.push(
      `<rect x="566" y="${y}" width="218" height="56" rx="8" fill="#ffffff" stroke="#edf0ea"/>`,
      `<text x="578" y="${y + 23}" font-size="8.5" font-weight="700" fill="#515a54">${escapeXml(task.title.slice(0, 24))}</text>`,
      `<text x="578" y="${y + 43}" font-size="8" font-weight="700" fill="#66866e">${escapeXml(status)}</text>`,
    );
  });

  const completed = tasks.filter((task) => task.status === "complete").length;
  parts.push(
    `<rect x="836" y="168" width="188" height="38" rx="8" fill="#eef5ef" stroke="#d7e5da"/>`,
    `<text x="930" y="192" text-anchor="middle" font-size="8.5" font-weight="700" fill="#66866e">Đã xong: ${completed}</text>`,
    `<rect x="836" y="212" width="188" height="38" rx="8" fill="#fbeceb" stroke="#e7cbc7"/>`,
    `<text x="930" y="236" text-anchor="middle" font-size="8.5" font-weight="700" fill="#b56a62">Chưa xong: ${tasks.length - completed}</text>`,
  );
  getOrderedTasks().forEach((task, index) => {
    const y = 266 + index * 64;
    const complete = task.status === "complete";
    parts.push(
      `<rect x="836" y="${y}" width="188" height="54" rx="8" fill="#ffffff" stroke="${complete ? "#c8dcca" : "#e7cbc7"}"/>`,
      `<text x="848" y="${y + 23}" font-size="8.5" font-weight="700" fill="#515a54">${escapeXml(task.title.slice(0, 20))}</text>`,
      `<text x="848" y="${y + 43}" font-size="8" font-weight="700" fill="${complete ? "#66866e" : "#b56a62"}">${complete ? "Hoàn thành" : "Chưa hoàn thành"}</text>`,
    );
  });
  parts.push(`</svg>`);
  return parts.join("");
}

function renderAll() {
  renderTasks();
  renderOverview();
}

const taskForm = $("#task-form");
if (taskForm) {
  taskForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const title = $("#task-title").value.trim();
    if (!title) return;
    const startTime = $("#task-start-time").value;
    const endTime = $("#task-end-time").value;
    if (startTime && endTime && endTime <= startTime) return;
    tasks.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title,
      startTime,
      endTime,
      status: "not-started",
    });
    saveTasks();
    taskForm.reset();
    renderAll();
  });
}

const taskList = $("#task-list-items");
if (taskList) {
  taskList.addEventListener("change", (event) => {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const task = tasks.find((item) => item.id === event.target.dataset.taskId);
    if (!task || !Object.prototype.hasOwnProperty.call(STATUS_LABELS, event.target.value)) return;
    task.status = event.target.value;
    saveTasks();
    renderAll();
  });
}

const exportButton = $("#export-overview");
if (exportButton) {
  exportButton.addEventListener("click", () => {
    const blob = new Blob([buildOverviewSvg()], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `luu-do-tong-quan-${todayKey}.svg`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

const startAppButton = $("#start-app");
if (startAppButton) {
  startAppButton.addEventListener("click", () => {
    window.location.hash = "task-list";
  });
}

const appViews = document.querySelectorAll(".app-view");
const viewLinks = document.querySelectorAll(".navigation .nav-link");
const welcomeScreen = $("#welcome-screen");

function showActiveView() {
  const requestedView = window.location.hash.slice(1);
  const isWelcome = !requestedView || requestedView === "welcome";
  document.body.classList.toggle("welcome-open", isWelcome);
  if (welcomeScreen) welcomeScreen.hidden = !isWelcome;
  if (isWelcome) {
    viewLinks.forEach((link) => link.classList.remove("active"));
    return;
  }
  const activeView = Array.from(appViews).find((view) => view.dataset.view === requestedView) || appViews[0];
  appViews.forEach((view) => {
    view.hidden = view !== activeView;
  });
  viewLinks.forEach((link) => {
    const active = link.hash === `#${activeView.dataset.view}`;
    link.classList.toggle("active", active);
  });
}

window.addEventListener("hashchange", showActiveView);
showActiveView();
renderAll();
