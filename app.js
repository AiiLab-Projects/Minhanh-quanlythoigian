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
  { id: "math-homework", title: "Học Toán", status: "not-started" },
  { id: "literature", title: "Học Văn", status: "not-started" },
  { id: "english-vocabulary", title: "Học tiếng Anh", status: "not-started" },
  { id: "tidy-room", title: "Dọn phòng", status: "not-started" },
  { id: "exercise", title: "Tập thể dục", status: "not-started" },
  { id: "reading", title: "Đọc sách", status: "not-started" },
  { id: "homework", title: "Làm bài tập về nhà", status: "not-started" },
];
const DEFAULT_BLOCKS = [
  { id: "block-topic", name: "Chọn đề tài", input: "Mục tiêu, sở thích", output: "Một câu đề tài", minutes: 15, deps: [], selfLearn: false },
  { id: "block-research", name: "Tìm tư liệu", input: "Đề tài", output: "Danh sách tư liệu", minutes: 30, deps: ["block-topic"], selfLearn: true },
  { id: "block-outline", name: "Lập dàn ý", input: "Tư liệu", output: "Dàn ý chi tiết", minutes: 25, deps: ["block-research"], selfLearn: false },
  { id: "block-draft", name: "Viết bản nháp", input: "Dàn ý", output: "Bản nháp hoàn chỉnh", minutes: 50, deps: ["block-outline"], selfLearn: false },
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
    const blocks = Array.isArray(saved.blocks)
      ? saved.blocks
        .filter((block) => block && typeof block.id === "string" && typeof block.name === "string")
        .map((block) => ({
          id: block.id,
          name: block.name,
          input: typeof block.input === "string" ? block.input : "",
          output: typeof block.output === "string" ? block.output : "",
          minutes: Number.isFinite(block.minutes) && block.minutes >= 1 && block.minutes <= 1440
            ? Math.round(block.minutes)
            : 25,
          deps: Array.isArray(block.deps) ? block.deps.filter((id) => typeof id === "string") : [],
          selfLearn: block.selfLearn === true,
        }))
      : DEFAULT_BLOCKS.map((block) => ({ ...block, deps: [...block.deps] }));
    const tasks = Array.isArray(saved.tasks)
      ? saved.tasks
        .filter((task) => task && typeof task.id === "string" && typeof task.title === "string")
        .map((task) => ({
          id: task.id,
          title: task.title,
          startTime: /^\d{2}:\d{2}$/.test(task.startTime) ? task.startTime : "",
          endTime: /^\d{2}:\d{2}$/.test(task.endTime) ? task.endTime : "",
          status: Object.prototype.hasOwnProperty.call(TASK_STATUS_LABELS, task.status)
            ? task.status
            : task.completed === true ? "complete" : "not-started",
          reminderAt: Number.isFinite(task.reminderAt) ? task.reminderAt : null,
        }))
      : DEFAULT_TASKS.map((task) => ({ ...task, reminderAt: null }));
    return {
      goal: Number.isFinite(goal) && goal >= 15 && goal <= 1440 ? goal : DEFAULT_GOAL,
      reminderIntervalMinutes: REMINDER_INTERVAL_OPTIONS.includes(reminderIntervalMinutes)
        ? reminderIntervalMinutes
        : DEFAULT_REMINDER_INTERVAL_MINUTES,
      records: saved.records && typeof saved.records === "object" ? saved.records : {},
      blocksStartTime: /^\d{2}:\d{2}$/.test(saved.blocksStartTime) ? saved.blocksStartTime : "",
      tasks,
      blocks,
    };
  } catch (error) {
    console.error("Không thể đọc dữ liệu đã lưu:", error);
    return {
      goal: DEFAULT_GOAL,
      reminderIntervalMinutes: DEFAULT_REMINDER_INTERVAL_MINUTES,
      records: {},
      blocksStartTime: "",
      tasks: DEFAULT_TASKS.map((task) => ({ ...task, reminderAt: null })),
      blocks: DEFAULT_BLOCKS.map((block) => ({ ...block, deps: [...block.deps] })),
    };
  }
}

let data = loadData();

function getOrderedTasks() {
  return data.tasks
    .map((task, originalIndex) => ({ task, originalIndex }))
    .sort((left, right) => {
      const leftTime = /^\d{2}:\d{2}$/.test(left.task.startTime) ? left.task.startTime : "";
      const rightTime = /^\d{2}:\d{2}$/.test(right.task.startTime) ? right.task.startTime : "";
      if (leftTime && rightTime) {
        const comparison = leftTime.localeCompare(rightTime);
        return comparison !== 0 ? comparison : left.originalIndex - right.originalIndex;
      }
      if (leftTime) return -1;
      if (rightTime) return 1;
      return left.originalIndex - right.originalIndex;
    })
    .map(({ task }) => task);
}

function syncTaskDependentData() {
  if (data.tasks.length > 0) return false;

  let changed = false;
  if (data.blocks.length > 0) {
    data.blocks = [];
    changed = true;
  }
  if (data.blocksStartTime) {
    data.blocksStartTime = "";
    changed = true;
  }
  data.tasks.forEach((task) => {
    if (task.reminderAt !== null) {
      task.reminderAt = null;
      changed = true;
    }
  });
  return changed;
}

if (syncTaskDependentData()) saveData();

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
  if (!data.tasks.length) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "Chưa có công việc nào trong danh sách.";
    list.append(empty);
    return;
  }
  data.tasks.forEach((task) => {
    const item = document.createElement("li");
    item.className = "task-item";
    const content = document.createElement("div");
    content.className = "task-content";
    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;
    content.append(title);
    if (task.startTime || task.endTime) {
      const time = document.createElement("span");
      time.className = "task-time";
      if (task.startTime && task.endTime) {
        time.textContent = `Thời gian: ${task.startTime} — ${task.endTime}`;
      } else if (task.startTime) {
        time.textContent = `Bắt đầu: ${task.startTime}`;
      } else {
        time.textContent = `Kết thúc: ${task.endTime}`;
      }
      content.append(time);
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

function renderOverview() {
  const taskList = $("#overview-task-list");
  const blockList = $("#overview-block-list");
  const statusList = $("#overview-status-list");
  const resultSummary = $("#overview-result-summary");
  const resultList = $("#overview-result-list");
  if (!taskList || !blockList || !statusList || !resultSummary || !resultList) return;

  taskList.replaceChildren();
  data.tasks.forEach((task) => {
    const item = document.createElement("div");
    item.className = "overview-task";
    const title = document.createElement("strong");
    title.textContent = task.title;
    item.append(title);
    if (task.startTime || task.endTime) {
      const time = document.createElement("span");
      time.className = "overview-task-time";
      if (task.startTime && task.endTime) {
        time.textContent = `${task.startTime} — ${task.endTime}`;
      } else if (task.startTime) {
        time.textContent = `Từ ${task.startTime}`;
      } else {
        time.textContent = `Đến ${task.endTime}`;
      }
      item.append(time);
    }
    taskList.append(item);
  });
  if (!data.tasks.length) {
    const empty = document.createElement("div");
    empty.className = "overview-empty";
    empty.textContent = "Chưa có công việc trong danh sách";
    taskList.append(empty);
  }

  blockList.replaceChildren();
  getOrderedTasks().forEach((task, index) => {
    const item = document.createElement("div");
    item.className = "overview-block";
    const number = document.createElement("span");
    number.className = "overview-block-index";
    number.textContent = String(index + 1).padStart(2, "0");
    const title = document.createElement("strong");
    title.textContent = task.title;
    const minutes = document.createElement("span");
    if (task.startTime && task.endTime) {
      minutes.textContent = `${task.startTime} — ${task.endTime}`;
    } else if (task.startTime) {
      minutes.textContent = `Từ ${task.startTime}`;
    } else if (task.endTime) {
      minutes.textContent = `Đến ${task.endTime}`;
    } else {
      minutes.textContent = "Chưa chọn giờ";
    }
    item.append(number, title, minutes);
    blockList.append(item);
  });
  if (!data.tasks.length) {
    const empty = document.createElement("div");
    empty.className = "overview-empty";
    empty.textContent = "Chưa có công việc để sắp xếp";
    blockList.append(empty);
  }

  statusList.replaceChildren();
  getOrderedTasks().forEach((task) => {
    const item = document.createElement("div");
    item.className = "overview-status";
    const title = document.createElement("strong");
    title.textContent = task.title;
    const status = document.createElement("span");
    status.className = `overview-status-badge ${task.status}`;
    status.textContent = TASK_STATUS_LABELS[task.status] || TASK_STATUS_LABELS["not-started"];
    item.append(title, status);
    statusList.append(item);
  });
  if (!data.tasks.length) {
    const empty = document.createElement("div");
    empty.className = "overview-empty";
    empty.textContent = "Chưa có công việc để theo dõi";
    statusList.append(empty);
  }

  const completedTasks = data.tasks.filter((task) => task.status === "complete").length;
  resultSummary.replaceChildren();
  const completed = document.createElement("strong");
  completed.className = "overview-result-completed";
  completed.textContent = `Đã xong: ${completedTasks}`;
  const incomplete = document.createElement("strong");
  incomplete.className = "overview-result-incomplete";
  incomplete.textContent = `Chưa xong: ${data.tasks.length - completedTasks}`;
  resultSummary.append(completed, incomplete);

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
  if (!data.tasks.length) {
    const empty = document.createElement("div");
    empty.className = "overview-empty";
    empty.textContent = "Chưa có kết quả";
    resultList.append(empty);
  }
}

function removeTask(id) {
  const taskIndex = data.tasks.findIndex((task) => task.id === id);
  if (taskIndex === -1) {
    console.error("Không tìm thấy công việc cần xóa.");
    showToast("Không thể xóa công việc.");
    return;
  }

  data.tasks.splice(taskIndex, 1);
  syncTaskDependentData();
  if (!data.tasks.length) {
    stopTimer();
    timerSeconds = DEFAULT_TIMER_SECONDS;
    $("#timer-note").textContent = "Một phiên ngắn — một bước tiến dài.";
  }
  saveData();
  renderTasks();
  renderOverview();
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
    reminder.textContent = Number.isFinite(task.reminderAt)
      ? `Nhắc lại lúc ${new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(task.reminderAt))}`
      : "Chưa có lịch nhắc";
    row.append(title, reminder);
    list.append(row);
  });
}

function getBlockDeps(block) {
  const ids = new Set(data.blocks.map((item) => item.id));
  return block.deps.filter((id) => ids.has(id) && id !== block.id);
}

function getBlockLevels() {
  const byId = new Map(data.blocks.map((block) => [block.id, block]));
  const levelOf = new Map();
  const visiting = new Set();
  let hasCycle = false;
  const visit = (block) => {
    if (levelOf.has(block.id)) return levelOf.get(block.id);
    if (visiting.has(block.id)) {
      hasCycle = true;
      return 0;
    }
    visiting.add(block.id);
    const deps = getBlockDeps(block);
    const level = deps.length ? Math.max(...deps.map((id) => visit(byId.get(id)))) + 1 : 0;
    visiting.delete(block.id);
    levelOf.set(block.id, level);
    return level;
  };
  data.blocks.forEach(visit);
  return { levelOf, hasCycle };
}

function getBlockOrder() {
  const byId = new Map(data.blocks.map((block) => [block.id, block]));
  const indegree = new Map(data.blocks.map((block) => [block.id, getBlockDeps(block).length]));
  const ready = data.blocks
    .filter((block) => indegree.get(block.id) === 0)
    .map((block) => block.id);
  const order = [];
  while (ready.length) {
    const id = ready.shift();
    order.push(byId.get(id));
    data.blocks.forEach((block) => {
      if (!getBlockDeps(block).includes(id)) return;
      indegree.set(block.id, indegree.get(block.id) - 1);
      if (indegree.get(block.id) === 0) ready.push(block.id);
    });
  }
  return order.length === data.blocks.length ? order : null;
}

function formatClock(totalMinutes) {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function getBlockStartMinutes() {
  const match = /^(\d{2}):(\d{2})$/.exec(data.blocksStartTime || "");
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatMinutes(totalMinutes) {
  const minutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} phút`;
  if (!rest) return `${hours} giờ`;
  return `${hours} giờ ${rest} phút`;
}

function renderBlockOptions() {
  const select = $("#block-deps");
  select.replaceChildren();
  data.blocks.forEach((block) => {
    const option = document.createElement("option");
    option.value = block.id;
    option.textContent = block.name;
    select.append(option);
  });
}

function renderBlockDiagram() {
  const wrap = $("#block-diagram");
  wrap.replaceChildren();
  if (!data.blocks.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Chưa có khối nào. Thêm khối đầu tiên để xem sơ đồ.";
    wrap.append(empty);
    return;
  }

  const { levelOf, hasCycle } = getBlockLevels();
  if (hasCycle) {
    const warning = document.createElement("p");
    warning.className = "block-warning";
    warning.textContent = "Có vòng phụ thuộc giữa các khối. Bỏ bớt phụ thuộc để sơ đồ và thứ tự làm rõ ràng.";
    wrap.append(warning);
  }

  const columns = [];
  data.blocks.forEach((block) => {
    const level = levelOf.get(block.id) || 0;
    if (!columns[level]) columns[level] = [];
    columns[level].push(block);
  });
  for (let index = 0; index < columns.length; index += 1) {
    if (!columns[index]) columns[index] = [];
  }

  const nodeWidth = 168;
  const nodeHeight = 78;
  const gapX = 54;
  const gapY = 12;
  const pad = 4;
  const maxRows = Math.max(...columns.map((column) => column.length), 1);
  const width = pad * 2 + columns.length * nodeWidth + Math.max(columns.length - 1, 0) * gapX;
  const height = pad * 2 + maxRows * nodeHeight + Math.max(maxRows - 1, 0) * gapY;

  const inner = document.createElement("div");
  inner.className = "block-diagram-inner";
  inner.style.width = `${width}px`;
  inner.style.height = `${height}px`;

  const positions = new Map();
  columns.forEach((column, levelIndex) => {
    column.forEach((block, rowIndex) => {
      positions.set(block.id, {
        x: pad + levelIndex * (nodeWidth + gapX),
        y: pad + rowIndex * (nodeHeight + gapY),
        width: nodeWidth,
        height: nodeHeight,
      });
    });
  });

  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "block-edges");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("aria-hidden", "true");
  const defs = document.createElementNS(ns, "defs");
  const marker = document.createElementNS(ns, "marker");
  marker.setAttribute("id", "block-arrow");
  marker.setAttribute("viewBox", "0 0 8 8");
  marker.setAttribute("refX", "7");
  marker.setAttribute("refY", "4");
  marker.setAttribute("markerWidth", "6");
  marker.setAttribute("markerHeight", "6");
  marker.setAttribute("orient", "auto");
  const arrow = document.createElementNS(ns, "path");
  arrow.setAttribute("d", "M0 0 L8 4 L0 8 z");
  arrow.setAttribute("fill", "#c3d2c4");
  marker.append(arrow);
  defs.append(marker);
  svg.append(defs);

  data.blocks.forEach((block) => {
    const to = positions.get(block.id);
    if (!to) return;
    getBlockDeps(block).forEach((depId) => {
      const from = positions.get(depId);
      if (!from) return;
      const x1 = from.x + from.width;
      const y1 = from.y + from.height / 2;
      const x2 = to.x - 2;
      const y2 = to.y + to.height / 2;
      const path = document.createElementNS(ns, "path");
      path.setAttribute(
        "d",
        `M${x1} ${y1} C${x1 + gapX / 2} ${y1} ${x2 - gapX / 2} ${y2} ${x2} ${y2}`,
      );
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "#d5e1d6");
      path.setAttribute("stroke-width", "1.4");
      path.setAttribute("marker-end", "url(#block-arrow)");
      svg.append(path);
    });
  });
  inner.append(svg);

  const order = getBlockOrder();
  const orderIndex = new Map((order || []).map((block, index) => [block.id, index + 1]));

  data.blocks.forEach((block) => {
    const position = positions.get(block.id);
    if (!position) return;
    const node = document.createElement("div");
    node.className = `block-node${block.selfLearn ? " self-learn" : ""}`;
    node.style.left = `${position.x}px`;
    node.style.top = `${position.y}px`;
    node.style.width = `${position.width}px`;
    node.style.height = `${position.height}px`;
    node.title = `${block.name}\nVào: ${block.input || "—"}\nRa: ${block.output || "—"}`;

    const step = document.createElement("span");
    step.className = "block-node-step";
    step.textContent = orderIndex.has(block.id) ? `BƯỚC ${orderIndex.get(block.id)}` : "CHƯA XẾP";
    const name = document.createElement("strong");
    name.className = "block-node-name";
    name.textContent = block.name;
    const time = document.createElement("span");
    time.className = "block-node-time";
    const nodeStart = getBlockStartMinutes();
    const nodeIndex = (order || []).findIndex((item) => item.id === block.id);
    const nodeOffset = nodeIndex === -1
      ? 0
      : order.slice(0, nodeIndex).reduce((sum, item) => sum + item.minutes, 0);
    time.textContent = nodeStart !== null && nodeIndex !== -1
      ? `${formatClock(nodeStart + nodeOffset)}–${formatClock(nodeStart + nodeOffset + block.minutes)} · ${block.minutes} phút`
      : `⏱ ${block.minutes} phút`;
    const flow = document.createElement("span");
    flow.className = "block-node-meta";
    flow.textContent = `${block.input || "—"} → ${block.output || "—"}`;
    node.append(step, name, time, flow);
    if (block.selfLearn) {
      const flag = document.createElement("span");
      flag.className = "block-node-flag";
      flag.textContent = "tự học";
      node.append(flag);
    }
    inner.append(node);
  });

  wrap.append(inner);
}

function renderBlockOrder() {
  const list = $("#block-order");
  list.replaceChildren();
  $("#block-total").textContent = "";
  if (!data.blocks.length) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "Chưa có khối nào để sắp thứ tự.";
    list.append(empty);
    return;
  }
  const order = getBlockOrder();
  if (!order) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "Không xếp được thứ tự vì các khối đang phụ thuộc vòng.";
    list.append(empty);
    return;
  }
  const startAt = getBlockStartMinutes();
  let elapsed = 0;
  order.forEach((block) => {
    const item = document.createElement("li");
    const name = document.createElement("strong");
    name.textContent = block.name;
    item.append(name);
    if (block.selfLearn) {
      const tag = document.createElement("span");
      tag.className = "learn-tag";
      tag.textContent = "cần tự học";
      item.append(tag);
    }

    const time = document.createElement("span");
    time.className = "block-order-time";
    time.textContent = startAt !== null
      ? `${formatClock(startAt + elapsed)}–${formatClock(startAt + elapsed + block.minutes)} · ${formatMinutes(block.minutes)}`
      : `phút ${elapsed}–${elapsed + block.minutes} · ${formatMinutes(block.minutes)}`;
    item.append(time);

    const focus = document.createElement("button");
    focus.type = "button";
    focus.className = "block-focus-button";
    focus.dataset.blockId = block.id;
    focus.textContent = `Tập trung ${block.minutes}′`;
    focus.title = `Bắt đầu phiên tập trung ${block.minutes} phút cho ${block.name}`;
    item.append(focus);

    const deps = getBlockDeps(block);
    if (deps.length) {
      const note = document.createElement("span");
      note.className = "block-order-deps";
      note.textContent = `sau: ${deps
        .map((id) => data.blocks.find((item) => item.id === id).name)
        .join(", ")}`;
      item.append(note);
    }
    elapsed += block.minutes;
    list.append(item);
  });

  const totalMinutes = data.blocks.reduce((sum, block) => sum + block.minutes, 0);
  const learnMinutes = data.blocks
    .filter((block) => block.selfLearn)
    .reduce((sum, block) => sum + block.minutes, 0);
  const clockRange = startAt !== null
    ? ` · ${formatClock(startAt)} → ${formatClock(startAt + totalMinutes)}`
    : "";
  $("#block-total").textContent =
    `Tổng ${formatMinutes(totalMinutes)} cho ${data.blocks.length} khối${clockRange} · Tự học ${formatMinutes(learnMinutes)}`;
}

function renderBlockLearn() {
  const list = $("#block-learn");
  list.replaceChildren();
  const learnBlocks = data.blocks.filter((block) => block.selfLearn);
  if (!learnBlocks.length) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "Chưa đánh dấu khối nào cần tự học thêm.";
    list.append(empty);
    return;
  }
  learnBlocks.forEach((block) => {
    const item = document.createElement("li");
    const name = document.createElement("strong");
    name.textContent = block.name;
    const detail = document.createElement("span");
    detail.textContent = `${formatMinutes(block.minutes)}${block.output ? ` · cần làm ra: ${block.output}` : ""}`;
    item.append(name, detail);
    list.append(item);
  });
}

function renderBlockList() {
  const list = $("#block-list");
  list.replaceChildren();
  data.blocks.forEach((block) => {
    const item = document.createElement("li");
    item.className = "block-item";
    const main = document.createElement("div");
    main.className = "block-item-main";
    const name = document.createElement("span");
    name.className = "block-item-name";
    name.textContent = block.name;
    const flow = document.createElement("span");
    flow.className = "block-item-flow";
    flow.textContent = `${block.input || "—"} → ${block.output || "—"}`;
    const time = document.createElement("span");
    time.className = "block-item-time";
    time.textContent = `⏱ ${formatMinutes(block.minutes)} dự kiến`;
    main.append(name, flow, time);
    const deps = getBlockDeps(block);
    if (deps.length) {
      const depNote = document.createElement("span");
      depNote.className = "block-item-deps";
      depNote.textContent = `Làm sau: ${deps
        .map((id) => data.blocks.find((entry) => entry.id === id).name)
        .join(", ")}`;
      main.append(depNote);
    }

    const actions = document.createElement("div");
    actions.className = "block-item-actions";
    const minutesLabel = document.createElement("label");
    minutesLabel.className = "block-minutes-field";
    const minutesInput = document.createElement("input");
    minutesInput.type = "number";
    minutesInput.min = "1";
    minutesInput.max = "1440";
    minutesInput.step = "5";
    minutesInput.className = "block-minutes-input";
    minutesInput.dataset.blockId = block.id;
    minutesInput.value = String(block.minutes);
    minutesInput.setAttribute("aria-label", `Thời lượng dự kiến của ${block.name} (phút)`);
    const minutesUnit = document.createElement("span");
    minutesUnit.textContent = "phút";
    minutesLabel.append(minutesInput, minutesUnit);

    const toggleLabel = document.createElement("label");
    toggleLabel.className = "learn-toggle";
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.className = "learn-toggle-input";
    toggle.dataset.blockId = block.id;
    toggle.checked = block.selfLearn;
    toggle.setAttribute("aria-label", `Đánh dấu ${block.name} là khối cần tự học thêm`);
    const toggleText = document.createElement("span");
    toggleText.textContent = "Tự học";
    toggleLabel.append(toggle, toggleText);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-block";
    remove.dataset.blockId = block.id;
    remove.setAttribute("aria-label", `Xóa khối ${block.name}`);
    remove.title = "Xóa khối";
    remove.textContent = "×";

    actions.append(minutesLabel, toggleLabel, remove);
    item.append(main, actions);
    list.append(item);
  });
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapText(text, maxChars, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  words.forEach((word) => {
    if (!line) {
      line = word;
    } else if ((line + " " + word).length <= maxChars) {
      line += ` ${word}`;
    } else {
      lines.push(line);
      line = word;
    }
  });
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1].slice(0, Math.max(maxChars - 1, 1))}…`;
  return kept;
}

function buildDiagramSvg() {
  const { levelOf, hasCycle } = getBlockLevels();
  const order = getBlockOrder();
  const orderIndex = new Map((order || []).map((block, index) => [block.id, index + 1]));

  const columns = [];
  data.blocks.forEach((block) => {
    const level = levelOf.get(block.id) || 0;
    if (!columns[level]) columns[level] = [];
    columns[level].push(block);
  });
  for (let index = 0; index < columns.length; index += 1) {
    if (!columns[index]) columns[index] = [];
  }

  const nodeWidth = 200;
  const nodeHeight = 108;
  const gapX = 64;
  const gapY = 16;
  const pad = 28;
  const header = 78;
  const footer = 44;
  const maxRows = Math.max(...columns.map((column) => column.length), 1);
  const width = pad * 2 + columns.length * nodeWidth + Math.max(columns.length - 1, 0) * gapX;
  const height = header + pad + maxRows * nodeHeight + Math.max(maxRows - 1, 0) * gapY + footer;

  const positions = new Map();
  columns.forEach((column, levelIndex) => {
    column.forEach((block, rowIndex) => {
      positions.set(block.id, {
        x: pad + levelIndex * (nodeWidth + gapX),
        y: header + rowIndex * (nodeHeight + gapY),
      });
    });
  });

    const totalMinutes = data.blocks.reduce((sum, block) => sum + block.minutes, 0);
  const learnMinutes = data.blocks
    .filter((block) => block.selfLearn)
    .reduce((sum, block) => sum + block.minutes, 0);
  const startMinutes = getBlockStartMinutes();
  const clockOf = (block) => {
    if (startMinutes === null || !order) return "";
    const offset = order
      .slice(0, order.findIndex((item) => item.id === block.id))
      .reduce((sum, item) => sum + item.minutes, 0);
    return `${formatClock(startMinutes + offset)}–${formatClock(startMinutes + offset + block.minutes)}`;
  };
  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="DM Sans, Arial, sans-serif">`,
  );
  parts.push(
    "<defs><marker id=\"arrow\" viewBox=\"0 0 8 8\" refX=\"7\" refY=\"4\" markerWidth=\"6\" markerHeight=\"6\" orient=\"auto\"><path d=\"M0 0 L8 4 L0 8 z\" fill=\"#b9cdbc\"/></marker></defs>",
  );
  parts.push(`<rect width="${width}" height="${height}" fill="#fbfcfa"/>`);
  parts.push(
    `<text x="${pad}" y="36" font-size="16" font-weight="700" fill="#343c37">Lưu đồ sản phẩm</text>`,
  );
  parts.push(
    `<text x="${pad}" y="56" font-size="10" fill="#8b938e">${escapeXml(
      `${data.blocks.length} khối · Tổng ${formatMinutes(totalMinutes)}${startMinutes !== null && order
        ? ` · ${formatClock(startMinutes)} → ${formatClock(startMinutes + totalMinutes)}`
        : ""} · Tự học ${formatMinutes(learnMinutes)}`,
    )}${hasCycle ? " · có vòng phụ thuộc" : ""}</text>`,
  );

  data.blocks.forEach((block) => {
    const to = positions.get(block.id);
    if (!to) return;
    getBlockDeps(block).forEach((depId) => {
      const from = positions.get(depId);
      if (!from) return;
      const x1 = from.x + nodeWidth;
      const y1 = from.y + nodeHeight / 2;
      const x2 = to.x - 3;
      const y2 = to.y + nodeHeight / 2;
      parts.push(
        `<path d="M${x1} ${y1} C${x1 + gapX / 2} ${y1} ${x2 - gapX / 2} ${y2} ${x2} ${y2}" fill="none" stroke="#cddccf" stroke-width="1.6" marker-end="url(#arrow)"/>`,
      );
    });
  });

  data.blocks.forEach((block) => {
    const position = positions.get(block.id);
    if (!position) return;
    const { x, y } = position;
    const stepLabel = orderIndex.has(block.id)
      ? `BƯỚC ${orderIndex.get(block.id)}`
      : "CHƯA XẾP";
    const nameLines = wrapText(block.name, 27, 2);
    const flowLines = wrapText(
      `${block.input || "—"} → ${block.output || "—"}`,
      36,
      2,
    );
    const timeY = y + 37 + nameLines.length * 14 + 3;

    parts.push(
      `<g><rect x="${x}" y="${y}" width="${nodeWidth}" height="${nodeHeight}" rx="10" fill="${block.selfLearn ? "#fdfaf2" : "#ffffff"}" stroke="${block.selfLearn ? "#e8d7b4" : "#dfe8df"}"/>`,
    );
    parts.push(
      `<text x="${x + 12}" y="${y + 19}" font-size="8" font-weight="700" fill="#8ba98f" letter-spacing="0.6">${escapeXml(stepLabel)}</text>`,
    );
    if (block.selfLearn) {
      parts.push(
        `<rect x="${x + nodeWidth - 58}" y="${y + 10}" width="46" height="14" rx="7" fill="#f4e7cd"/>`,
      );
      parts.push(
        `<text x="${x + nodeWidth - 35}" y="${y + 20}" font-size="7.5" font-weight="700" fill="#9b8055" text-anchor="middle">tự học</text>`,
      );
    }
    nameLines.forEach((line, index) => {
      parts.push(
        `<text x="${x + 12}" y="${y + 37 + index * 14}" font-size="11" font-weight="700" fill="#3f4a43">${escapeXml(line)}</text>`,
      );
    });
    const clock = clockOf(block);
    parts.push(
      `<text x="${x + 12}" y="${timeY}" font-size="9" font-weight="700" fill="#6f8f78">${escapeXml(
        clock ? `${clock} · ${block.minutes} phút` : `Thời lượng: ${block.minutes} phút`,
      )}</text>`,
    );
    flowLines.forEach((line, index) => {
      parts.push(
        `<text x="${x + 12}" y="${timeY + 15 + index * 11}" font-size="8.5" fill="#98a19a">${escapeXml(line)}</text>`,
      );
    });
    parts.push("</g>");
  });

  const legendY = height - 20;
  parts.push(
    `<rect x="${pad}" y="${legendY - 9}" width="10" height="10" rx="3" fill="#ffffff" stroke="#dfe8df"/>`,
  );
  parts.push(
    `<text x="${pad + 16}" y="${legendY}" font-size="9" fill="#8b938e">Khối thường</text>`,
  );
  parts.push(
    `<rect x="${pad + 92}" y="${legendY - 9}" width="10" height="10" rx="3" fill="#fdfaf2" stroke="#e8d7b4"/>`,
  );
  parts.push(
    `<text x="${pad + 108}" y="${legendY}" font-size="9" fill="#8b938e">Cần tự học thêm</text>`,
  );
  parts.push(
    `<text x="${pad + 220}" y="${legendY}" font-size="9" fill="#8b938e">Mũi tên: khối phải làm trước</text>`,
  );
  parts.push("</svg>");
  return parts.join("");
}

function renderBlocks() {
  renderBlockOptions();
  renderBlockDiagram();
  renderBlockOrder();
  renderBlockLearn();
  renderBlockList();
  renderOverview();
}

$("#block-start-time").addEventListener("change", (event) => {
  const value = event.target.value;
  if (!/^\d{2}:\d{2}$/.test(value)) {
    event.target.value = data.blocksStartTime;
    return;
  }
  data.blocksStartTime = value;
  saveData();
  renderBlocks();
  showToast("Đã cập nhật giờ bắt đầu kế hoạch.");
});

$("#export-diagram").addEventListener("click", () => {
  if (!data.blocks.length) {
    showToast("Chưa có khối nào để lưu lưu đồ.");
    return;
  }
  const blob = new Blob([buildDiagramSvg()], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `luu-do-san-pham-${todayKey}.svg`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("Đã lưu lưu đồ sản phẩm về máy.");
});

function buildOverviewSvg() {
  const width = 1080;
  const height = 760;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial, sans-serif">`,
    `<rect width="${width}" height="${height}" fill="#ffffff"/>`,
    `<defs><marker id="overview-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="#9fb1a1"/></marker></defs>`,
    `<text x="40" y="42" font-size="12" font-weight="700" fill="#91a598" letter-spacing="1.5">LƯU ĐỒ CỤ THỂ — CHẬMLẠI</text>`,
  ];

  const stage = (x, w, title, number) => {
    parts.push(
      `<rect x="${x}" y="78" width="${w}" height="540" rx="14" fill="#fcfdfb" stroke="#e8ece6"/>`,
      `<rect x="${x + 18}" y="96" width="34" height="34" rx="9" fill="#edf4ef"/>`,
      `<text x="${x + 35}" y="118" text-anchor="middle" font-size="9" font-weight="700" fill="#66866e">${number}</text>`,
      `<text x="${x + 18}" y="151" font-size="13" font-weight="700" fill="#414b45">${escapeXml(title)}</text>`,
    );
  };

  stage(40, 250, "Ghi các việc cụ thể", "01");
  stage(310, 220, "Sắp xếp công việc từ đầu đến cuối", "02");
  stage(550, 250, "Tên công việc và trạng thái", "03");
  stage(820, 220, "Kết quả", "04");
  parts.push(
    `<text x="285" y="347" text-anchor="middle" font-size="18" fill="#a5b3a7">→</text>`,
    `<text x="520" y="347" text-anchor="middle" font-size="18" fill="#a5b3a7">→</text>`,
    `<text x="790" y="347" text-anchor="middle" font-size="18" fill="#a5b3a7">→</text>`,
  );

  data.tasks.forEach((task, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = 58 + column * 112;
    const y = 168 + row * 82;
    const fill = task.status === "complete" ? "#f7fbf7" : task.status === "in-progress" ? "#faf8fd" : "#ffffff";
    const stroke = task.status === "complete" ? "#c8dcca" : task.status === "in-progress" ? "#d8d2e7" : "#edf0ea";
    parts.push(
      `<rect x="${x}" y="${y}" width="104" height="68" rx="8" fill="${fill}" stroke="${stroke}"/>`,
      `<text x="${x + 8}" y="${y + 25}" font-size="8.5" font-weight="700" fill="#515a54">${escapeXml(task.title.slice(0, 14))}</text>`,
    );
    let timeLabel = "";
    if (task.startTime && task.endTime) timeLabel = `${task.startTime} — ${task.endTime}`;
    else if (task.startTime) timeLabel = `Từ ${task.startTime}`;
    else if (task.endTime) timeLabel = `Đến ${task.endTime}`;
    if (timeLabel) {
      parts.push(`<text x="${x + 8}" y="${y + 48}" font-size="7.5" fill="#66866e">${escapeXml(timeLabel)}</text>`);
    }
  });

  getOrderedTasks().forEach((task, index) => {
    const y = 168 + index * 92;
    let timeLabel = "Chưa chọn giờ";
    if (task.startTime && task.endTime) timeLabel = `${task.startTime} — ${task.endTime}`;
    else if (task.startTime) timeLabel = `Từ ${task.startTime}`;
    else if (task.endTime) timeLabel = `Đến ${task.endTime}`;
    parts.push(
      `<circle cx="334" cy="${y + 28}" r="14" fill="#f1f4ed"/>`,
      `<text x="334" y="${y + 32}" text-anchor="middle" font-size="8" font-weight="700" fill="#7a897d">${String(index + 1).padStart(2, "0")}</text>`,
      `<rect x="356" y="${y}" width="158" height="56" rx="8" fill="#ffffff" stroke="#edf0ea"/>`,
      `<text x="368" y="${y + 23}" font-size="8.5" font-weight="700" fill="#515a54">${escapeXml(task.title.slice(0, 18))}</text>`,
      `<text x="368" y="${y + 43}" font-size="7.5" fill="#66866e">${escapeXml(timeLabel)}</text>`,
    );
  });

  getOrderedTasks().forEach((task, index) => {
    const y = 168 + index * 92;
    const status = TASK_STATUS_LABELS[task.status] || TASK_STATUS_LABELS["not-started"];
    const fill = task.status === "complete" ? "#eef5ef" : task.status === "in-progress" ? "#f2eff9" : "#f6f2e9";
    const color = task.status === "complete" ? "#66866e" : task.status === "in-progress" ? "#77709a" : "#9b8055";
    parts.push(
      `<rect x="566" y="${y}" width="218" height="56" rx="8" fill="#ffffff" stroke="#edf0ea"/>`,
      `<text x="578" y="${y + 23}" font-size="8.5" font-weight="700" fill="#515a54">${escapeXml(task.title.slice(0, 24))}</text>`,
      `<rect x="578" y="${y + 32}" width="112" height="16" rx="8" fill="${fill}"/>`,
      `<text x="634" y="${y + 43}" text-anchor="middle" font-size="8" font-weight="700" fill="${color}">${escapeXml(status)}</text>`,
    );
  });

  if (!data.tasks.length) {
    parts.push(`<rect x="566" y="168" width="218" height="56" rx="8" fill="#ffffff" stroke="#dde5df"/>`,
      `<text x="675" y="201" text-anchor="middle" font-size="9" fill="#929b94">Chưa có công việc để theo dõi</text>`);
  }

  const completedCount = data.tasks.filter((task) => task.status === "complete").length;
  parts.push(
    `<rect x="836" y="168" width="188" height="38" rx="8" fill="#eef5ef" stroke="#d7e5da"/>`,
    `<text x="930" y="192" text-anchor="middle" font-size="8.5" font-weight="700" fill="#66866e">Đã xong: ${completedCount}</text>`,
    `<rect x="836" y="212" width="188" height="38" rx="8" fill="#fbeceb" stroke="#e7cbc7"/>`,
    `<text x="930" y="236" text-anchor="middle" font-size="8.5" font-weight="700" fill="#b56a62">Chưa xong: ${data.tasks.length - completedCount}</text>`,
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

  parts.push(
    `<rect x="40" y="650" width="1000" height="72" rx="10" fill="#f8faf7" stroke="#edf0ea"/>`,
    `<text x="58" y="679" font-size="8" font-weight="700" fill="#91a598" letter-spacing=".7">HỖ TRỢ RIÊNG</text>`,
    `<text x="58" y="704" font-size="11" font-weight="700" fill="#627063">Ghi thời gian mạng xã hội</text>`,
    `<text x="420" y="704" font-size="9" fill="#929b94">Chọn ứng dụng → nhập số phút → xem lại các lần sử dụng</text>`,
    `</svg>`,
  );
  return parts.join("");
}

$("#export-overview").addEventListener("click", () => {
  const blob = new Blob([buildOverviewSvg()], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `luu-do-tong-quan-${todayKey}.svg`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("Đã lưu lưu đồ tổng quan về máy.");
});

$("#block-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("#block-name").value.trim();
  if (!name) {
    showToast("Vui lòng nhập tên khối.");
    return;
  }
  const minutes = Number($("#block-minutes").value);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    showToast("Thời lượng khối phải là số phút từ 1 đến 1440.");
    return;
  }
  const deps = Array.from($("#block-deps").selectedOptions).map((option) => option.value);
  data.blocks.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    input: $("#block-input").value.trim(),
    output: $("#block-output").value.trim(),
    minutes,
    deps: [...new Set(deps)],
    selfLearn: $("#block-self-learn").checked,
  });
  saveData();
  renderBlocks();
  $("#block-form").reset();
  showToast("Đã thêm khối vào sơ đồ.");
});

$("#block-list").addEventListener("change", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  const block = data.blocks.find((item) => item.id === target.dataset.blockId);
  if (!block) {
    showToast("Không tìm thấy khối cần cập nhật.");
    return;
  }

  if (target.classList.contains("learn-toggle-input")) {
    block.selfLearn = target.checked;
    saveData();
    renderBlocks();
    showToast(block.selfLearn ? "Đã đánh dấu khối cần tự học." : "Đã bỏ đánh dấu tự học.");
    return;
  }

  if (target.classList.contains("block-minutes-input")) {
    const minutes = Number(target.value);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      showToast("Thời lượng khối phải là số phút từ 1 đến 1440.");
      renderBlocks();
      return;
    }
    block.minutes = minutes;
    saveData();
    renderBlocks();
    showToast("Đã cập nhật thời lượng khối.");
  }
});

$("#block-order").addEventListener("click", (event) => {
  const button = event.target.closest(".block-focus-button");
  if (!button) return;
  const block = data.blocks.find((item) => item.id === button.dataset.blockId);
  if (!block) {
    showToast("Không tìm thấy khối cần tập trung.");
    return;
  }
  stopTimer();
  timerSeconds = block.minutes * 60;
  renderTimer();
  $("#timer-note").textContent = `${block.name} — ${block.minutes} phút tập trung.`;
  window.location.hash = "#focus";
  showToast(`Đã đặt phiên tập trung ${block.minutes} phút cho ${block.name}.`);
});

$("#block-list").addEventListener("click", (event) => {
  const button = event.target.closest(".delete-block");
  if (!button) return;
  const id = button.dataset.blockId;
  const index = data.blocks.findIndex((block) => block.id === id);
  if (index === -1) {
    showToast("Không tìm thấy khối cần xóa.");
    return;
  }
  data.blocks.splice(index, 1);
  data.blocks.forEach((block) => {
    block.deps = block.deps.filter((depId) => depId !== id);
  });
  saveData();
  renderBlocks();
  showToast("Đã xóa khối.");
});

function initializeTaskReminders() {
  const now = Date.now();
  let changed = false;
  data.tasks.forEach((task) => {
    if (task.status === "complete") {
      if (task.reminderAt !== null) {
        task.reminderAt = null;
        changed = true;
      }
    } else if (!Number.isFinite(task.reminderAt)) {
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
  const startTime = $("#task-start-time").value;
  const endTime = $("#task-end-time").value;
  if (startTime && endTime && endTime <= startTime) {
    showToast("Giờ kết thúc phải sau giờ bắt đầu.");
    return;
  }
  data.tasks.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    startTime,
    endTime,
    status: "not-started",
    reminderAt: Date.now() + getReminderIntervalMs(),
  });
  saveData();
  renderTasks();
  renderOverview();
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
  renderTasks();
  renderOverview();
  renderConditions();
  renderOverview();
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

if (!data.blocksStartTime && data.tasks.length && data.blocks.length) {
  const now = new Date();
  const rounded = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 5) * 5;
  data.blocksStartTime = formatClock(rounded);
  saveData();
}
$("#block-start-time").value = data.blocksStartTime;
initializeTaskReminders();
renderToday();
renderTasks();
renderOverview();
renderConditions();
renderStatus();
renderLoop();
renderBlocks();
renderTimer();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") scheduleTaskReminders();
});
window.addEventListener("focus", scheduleTaskReminders);
scheduleTaskReminders();

const appViews = document.querySelectorAll(".app-view");
const viewLinks = document.querySelectorAll(".navigation .nav-link");
const welcomeScreen = $("#welcome-screen");
const startAppButton = $("#start-app");

function showActiveView() {
  const requestedView = window.location.hash.slice(1);
  const isWelcome = !requestedView || requestedView === "welcome";
  document.body.classList.toggle("welcome-open", isWelcome);
  if (welcomeScreen) welcomeScreen.hidden = !isWelcome;

  if (isWelcome) {
    viewLinks.forEach((link) => {
      link.classList.remove("active");
      link.removeAttribute("aria-current");
    });
    return;
  }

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
if (startAppButton) {
  startAppButton.addEventListener("click", () => {
    window.location.hash = "tracking";
  });
}
showActiveView();
