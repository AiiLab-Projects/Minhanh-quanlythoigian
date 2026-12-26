const STORAGE_KEY = "quan-ly-thoi-gian-mot-ngay-v1";

const $ = (selector) => document.querySelector(selector);

function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    const key = dateKey();
    if (!Array.isArray(saved[key])) return [];
    return saved[key].filter((task) =>
      task &&
      typeof task.id === "string" &&
      typeof task.name === "string"
    );
  } catch (error) {
    console.error("Không thể đọc công việc đã lưu:", error);
    return [];
  }
}

let tasks = loadTasks();

function saveTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    saved[dateKey()] = tasks;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch (error) {
    console.error("Không thể lưu công việc:", error);
    showToast("Không thể lưu dữ liệu trên thiết bị.");
  }
}

function formatToday() {
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());
}

function orderedTasks() {
  return tasks.slice().sort((a, b) => {
    const aTime = a.start || "99:99";
    const bTime = b.start || "99:99";
    return aTime.localeCompare(bTime);
  });
}

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML;
}

function renderStats() {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed).length;
  const incomplete = total - completed;
  const percent = total ? Math.round((completed / total) * 100) : 0;

  $("#total-count").textContent = String(total);
  $("#completed-count").textContent = String(completed);
  $("#incomplete-count").textContent = String(incomplete);
  $("#progress-percent").textContent = `${percent}%`;
  $("#progress-ring").style.setProperty("--progress", `${percent * 3.6}deg`);
  $("#progress-ring").setAttribute("aria-valuenow", String(percent));
  $("#schedule-count").textContent = `${total} công việc`;
}

function renderSchedule() {
  const list = $("#schedule-list");
  list.replaceChildren();

  const ordered = orderedTasks();
  if (!ordered.length) {
    const empty = document.createElement("div");
    empty.className = "schedule-empty";
    empty.innerHTML = "<span aria-hidden=\"true\">☼</span><strong>Chưa có công việc trong ngày</strong><p>Hãy thêm công việc đầu tiên để bắt đầu lịch trình.</p>";
    list.append(empty);
    return;
  }

  ordered.forEach((task) => {
    const item = document.createElement("article");
    item.className = `schedule-item ${task.completed ? "completed" : "incomplete"}`;

    const time = document.createElement("div");
    time.className = "schedule-time";
    time.innerHTML = `<strong>${escapeHtml(task.start)}</strong><span>${escapeHtml(task.end)}</span>`;

    const marker = document.createElement("button");
    marker.type = "button";
    marker.className = "complete-button";
    marker.setAttribute("aria-label", task.completed ? `Bỏ đánh dấu hoàn thành ${task.name}` : `Đánh dấu hoàn thành ${task.name}`);
    marker.setAttribute("title", task.completed ? "Chưa hoàn thành" : "Đánh dấu hoàn thành");
    marker.textContent = task.completed ? "✓" : "";
    marker.addEventListener("click", () => toggleCompleted(task.id));

    const content = document.createElement("div");
    content.className = "schedule-content";
    const title = document.createElement("h3");
    title.textContent = task.name;
    content.append(title);
    if (task.note) {
      const note = document.createElement("p");
      note.textContent = task.note;
      content.append(note);
    }

    const actions = document.createElement("div");
    actions.className = "schedule-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "icon-button edit-button";
    edit.textContent = "Sửa";
    edit.addEventListener("click", () => startEdit(task.id));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "icon-button delete-button";
    remove.textContent = "Xóa";
    remove.addEventListener("click", () => deleteTask(task.id));
    actions.append(edit, remove);

    item.append(time, marker, content, actions);
    list.append(item);
  });
}

function render() {
  renderStats();
  renderSchedule();
}

function clearErrors() {
  $("#name-error").textContent = "";
  $("#time-error").textContent = "";
  $("#task-name").classList.remove("invalid");
  $("#start-time").classList.remove("invalid");
  $("#end-time").classList.remove("invalid");
  $("#start-time").removeAttribute("aria-invalid");
  $("#end-time").removeAttribute("aria-invalid");
}

function timeToMinutes(time) {
  if (!/^\d{2}:\d{2}$/.test(time)) return null;
  const [hours, minutes] = time.split(":").map(Number);
  if (hours > 23 || minutes > 59) return null;
  return (hours * 60) + minutes;
}

function resetForm() {
  $("#task-form").reset();
  $("#task-id").value = "";
  $("#form-eyebrow").textContent = "Công việc mới";
  $("#form-title").textContent = "Thêm công việc";
  $("#submit-button").innerHTML = 'Thêm công việc <span aria-hidden="true">＋</span>';
  $("#cancel-edit").hidden = true;
  clearErrors();
}

function startEdit(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task) return;
  $("#task-id").value = task.id;
  $("#task-name").value = task.name;
  $("#start-time").value = task.start;
  $("#end-time").value = task.end;
  $("#task-note").value = task.note || "";
  $("#form-eyebrow").textContent = "Chỉnh sửa";
  $("#form-title").textContent = "Cập nhật công việc";
  $("#submit-button").innerHTML = 'Lưu thay đổi <span aria-hidden="true">✓</span>';
  $("#cancel-edit").hidden = false;
  clearErrors();
  $("#task-name").focus();
}

function toggleCompleted(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task) return;
  task.completed = !task.completed;
  saveTasks();
  render();
  showToast(task.completed ? "Đã đánh dấu hoàn thành." : "Đã chuyển về chưa hoàn thành.");
}

function deleteTask(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task) return;
  if (!window.confirm(`Bạn có chắc muốn xóa công việc “${task.name}”?`)) return;
  tasks = tasks.filter((item) => item.id !== id);
  if ($("#task-id").value === id) resetForm();
  saveTasks();
  render();
  showToast("Đã xóa công việc.");
}

let toastTimeout = null;
function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 2200);
}

$("#today-date").textContent = formatToday();

document.querySelectorAll(".suggestion-button").forEach((button) => {
  button.addEventListener("click", () => {
    $("#task-name").value = button.dataset.taskName || "";
    $("#task-name").focus();
  });
});

$("#start-app").addEventListener("click", () => {
  $("#landing-page").classList.add("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

$("#go-home").addEventListener("click", () => {
  $("#landing-page").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

const helpDialog = $("#help-dialog");

$("#open-help").addEventListener("click", () => {
  if (typeof helpDialog.showModal === "function") {
    helpDialog.showModal();
  } else {
    helpDialog.setAttribute("open", "");
  }
});

$("#close-help").addEventListener("click", () => helpDialog.close());
$("#confirm-help").addEventListener("click", () => helpDialog.close());

helpDialog.addEventListener("click", (event) => {
  if (event.target === helpDialog) helpDialog.close();
});

$("#task-form").addEventListener("submit", (event) => {
  event.preventDefault();
  clearErrors();

  const name = $("#task-name").value.trim();
  const start = $("#start-time").value;
  const end = $("#end-time").value;
  const note = $("#task-note").value.trim();
  let valid = true;

  if (!name) {
    $("#name-error").textContent = "Vui lòng nhập tên công việc.";
    $("#task-name").classList.add("invalid");
    valid = false;
  }
  if (!start || !end) {
    $("#time-error").textContent = "Vui lòng chọn giờ bắt đầu và giờ kết thúc.";
    $("#start-time").classList.add("invalid");
    $("#end-time").classList.add("invalid");
    $("#start-time").setAttribute("aria-invalid", "true");
    $("#end-time").setAttribute("aria-invalid", "true");
    valid = false;
  } else if (timeToMinutes(end) <= timeToMinutes(start)) {
    $("#time-error").textContent = "Giờ kết thúc phải sau giờ bắt đầu trong cùng ngày.";
    $("#start-time").classList.add("invalid");
    $("#end-time").classList.add("invalid");
    $("#start-time").setAttribute("aria-invalid", "true");
    $("#end-time").setAttribute("aria-invalid", "true");
    showToast("Giờ kết thúc không hợp lệ.");
    valid = false;
  }
  if (!valid) {
    $("#end-time").focus();
    return;
  }

  const id = $("#task-id").value;
  if (id) {
    const task = tasks.find((item) => item.id === id);
    if (!task) return;
    task.name = name;
    task.start = start;
    task.end = end;
    task.note = note;
    showToast("Đã cập nhật công việc.");
  } else {
    tasks.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      start,
      end,
      note,
      completed: false,
    });
    showToast("Đã thêm công việc.");
  }

  saveTasks();
  resetForm();
  render();
});

$("#cancel-edit").addEventListener("click", resetForm);

render();
