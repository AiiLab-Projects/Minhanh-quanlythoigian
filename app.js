const STORAGE_KEY = "cham-lai-data-v1";
const DEFAULT_GOAL = 120;
const DEFAULT_TIMER_SECONDS = 25 * 60;

const $ = (selector) => document.querySelector(selector);
const todayKey = getDateKey(new Date());
let timerSeconds = DEFAULT_TIMER_SECONDS;
let timerInterval = null;
let toastTimeout = null;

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
    return {
      goal: Number.isFinite(goal) && goal >= 15 && goal <= 1440 ? goal : DEFAULT_GOAL,
      records: saved.records && typeof saved.records === "object" ? saved.records : {},
    };
  } catch (error) {
    console.error("Không thể đọc dữ liệu đã lưu:", error);
    return { goal: DEFAULT_GOAL, records: {} };
  }
}

let data = loadData();

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error("Không thể lưu dữ liệu:", error);
    showToast("Không thể lưu dữ liệu trên thiết bị này.");
  }
}

function getTodayEntries() {
  const entries = data.records[todayKey];
  return Array.isArray(entries) ? entries : [];
}

function getTotal(entries) {
  return entries.reduce((sum, entry) => sum + (Number(entry.minutes) || 0), 0);
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (!hours) return `${remainingMinutes} phút`;
  if (!remainingMinutes) return `${hours} giờ`;
  return `${hours} giờ ${remainingMinutes} phút`;
}

function renderToday() {
  const entries = getTodayEntries();
  const total = getTotal(entries);
  $("#today-usage").textContent = total.toLocaleString("vi-VN");
  $("#goal-input").value = data.goal;

  const progress = Math.min((total / data.goal) * 100, 100);
  const progressBar = $("#usage-progress");
  progressBar.style.width = `${progress}%`;
  progressBar.classList.toggle("over-goal", total > data.goal);
  progressBar.parentElement.setAttribute("aria-valuenow", String(Math.round(progress)));
  $("#goal-caption").textContent = total > data.goal
    ? `Bạn đã vượt mục tiêu ${formatDuration(total - data.goal)}. Ngày mai mình thử lại nhé.`
    : `Còn ${formatDuration(data.goal - total)} trong giới hạn hôm nay.`;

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

function renderChart() {
  const chart = $("#weekly-chart");
  chart.replaceChildren();
  const days = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    const key = getDateKey(date);
    days.push({
      key,
      label: new Intl.DateTimeFormat("vi-VN", { weekday: "short" }).format(date).replace(".", ""),
      total: getTotal(Array.isArray(data.records[key]) ? data.records[key] : []),
    });
  }
  const max = Math.max(data.goal, ...days.map((day) => day.total), 1);
  days.forEach((day) => {
    const column = document.createElement("div");
    column.className = `chart-day${day.key === todayKey ? " today" : ""}`;
    column.setAttribute("aria-label", `${day.label}: ${day.total} phút`);
    const value = document.createElement("span");
    value.className = "chart-value";
    value.textContent = day.total ? String(day.total) : "";
    const wrap = document.createElement("div");
    wrap.className = "chart-bar-wrap";
    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.style.height = `${Math.max(day.total ? (day.total / max) * 100 : 3, 3)}%`;
    wrap.append(bar);
    const label = document.createElement("span");
    label.className = "chart-day-label";
    label.textContent = day.label;
    column.append(value, wrap, label);
    chart.append(column);
  });
}

const tips = [
  ["Bắt đầu từ một khoảng nghỉ nhỏ", "Thử đặt điện thoại xuống trong 10 phút và để tâm trí được nghỉ ngơi."],
  ["Tắt bớt thông báo", "Chỉ giữ lại thông báo thật sự cần thiết. Bạn có thể chủ động mở ứng dụng khi muốn."],
  ["Để điện thoại xa tầm tay", "Khi làm việc hoặc ăn uống, hãy để điện thoại ở một chỗ khác trong phòng."],
  ["Thay thế thói quen cuộn màn hình", "Chọn một việc ngắn bạn thích: đi dạo, nghe nhạc hoặc trò chuyện với ai đó."],
  ["Dành buổi sáng cho chính mình", "Thử bắt đầu ngày mới mà chưa mở mạng xã hội trong 15 phút đầu tiên."],
];

function showRandomTip() {
  const currentTitle = $("#tip-title").textContent;
  const alternatives = tips.filter(([title]) => title !== currentTitle);
  const [title, copy] = alternatives[Math.floor(Math.random() * alternatives.length)];
  $("#tip-title").textContent = title;
  $("#tip-copy").textContent = copy;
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
  renderChart();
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

$("#goal-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const goal = Number($("#goal-input").value);
  if (!Number.isInteger(goal) || goal < 15 || goal > 1440) {
    showToast("Mục tiêu cần từ 15 đến 1440 phút.");
    return;
  }
  data.goal = goal;
  saveData();
  renderToday();
  renderChart();
  showToast("Đã cập nhật mục tiêu mỗi ngày.");
});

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
  renderChart();
  $("#minutes").value = "";
  showToast("Đã thêm thời gian sử dụng.");
});

$("#new-tip").addEventListener("click", showRandomTip);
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

renderToday();
renderChart();
renderTimer();
