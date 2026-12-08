let SUPABASE_URL = "";
let SUPABASE_KEY = "";
let TABLE_NAME = "tasks";
let editingTaskId = null;

function getHeaders() {
  const headers = {
    apikey: SUPABASE_KEY,
    "Content-Type": "application/json",
    Prefer: "return=representation"
  };
  if (SUPABASE_KEY.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${SUPABASE_KEY}`;
  }
  return headers;
}

function setStatus(message, isError = false) {
  const el = document.getElementById("status-message");
  el.textContent = message;
  el.className = "status-message " + (isError ? "error" : "success");
}

async function init() {
  try {
    const res = await fetch("config.json");
    if (!res.ok) throw new Error("Failed to load config.json");
    const config = await res.json();

    SUPABASE_URL = config.supabaseUrl.replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
    SUPABASE_KEY = config.supabasePublishableKey;
    TABLE_NAME = config.tableName || "tasks";

    await loadTasks();
  } catch (err) {
    setStatus(`Configuration error: ${err.message}`, true);
  }
}

async function loadTasks() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE_NAME}?select=*&order=id.asc`, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const tasks = await res.json();

    const list = document.getElementById("task-list");
    list.innerHTML = "";

    tasks.forEach((task) => {
      const item = document.createElement("div");
      item.className = `task-item ${task.completed ? "completed" : ""}`;
      item.setAttribute("data-id", task.id);

      item.innerHTML = `
        <div class="task-info">
          <span class="task-title">${escapeHtml(task.title)}</span>
          <p class="task-description">${escapeHtml(task.description || "")}</p>
          <span class="task-status">${task.completed ? "Completed" : "Incomplete"}</span>
        </div>
        <div class="task-actions">
          <button type="button" class="btn btn-secondary toggle-task">
            ${task.completed ? "Mark Incomplete" : "Mark Complete"}
          </button>
          <button type="button" class="btn btn-primary edit-task">Edit</button>
          <button type="button" class="btn btn-danger delete-task">Delete</button>
        </div>
      `;

      item.querySelector(".toggle-task").addEventListener("click", () => toggleTask(task.id, !task.completed));
      item.querySelector(".edit-task").addEventListener("click", () => startEdit(task));
      item.querySelector(".delete-task").addEventListener("click", () => deleteTask(task.id));

      list.appendChild(item);
    });
  } catch (err) {
    setStatus(`Failed to load tasks: ${err.message}`, true);
  }
}

document.getElementById("task-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("task-title").value.trim();
  const description = document.getElementById("task-description").value.trim();
  if (!title) return;

  try {
    if (editingTaskId !== null) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE_NAME}?id=eq.${editingTaskId}`, {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({ title, description })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStatus("Task updated.");
      resetForm();
    } else {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE_NAME}`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ title, description, completed: false })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStatus("Task added.");
      e.target.reset();
    }
    await loadTasks();
  } catch (err) {
    setStatus(`Failed to save task: ${err.message}`, true);
  }
});

function startEdit(task) {
  editingTaskId = task.id;
  document.getElementById("task-title").value = task.title;
  document.getElementById("task-description").value = task.description || "";
  document.getElementById("task-submit").textContent = "Update Task";
  document.getElementById("form-heading").textContent = "Edit Task";
  document.getElementById("cancel-edit").classList.remove("hidden");
}

function resetForm() {
  editingTaskId = null;
  document.getElementById("task-form").reset();
  document.getElementById("task-submit").textContent = "Add Task";
  document.getElementById("form-heading").textContent = "Add New Task";
  document.getElementById("cancel-edit").classList.add("hidden");
}

document.getElementById("cancel-edit").addEventListener("click", resetForm);

async function toggleTask(id, completed) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE_NAME}?id=eq.${id}`, {
      method: "PATCH",
      headers: getHeaders(),
      body: JSON.stringify({ completed })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    setStatus("Task status updated.");
    await loadTasks();
  } catch (err) {
    setStatus(`Failed to update status: ${err.message}`, true);
  }
}

async function deleteTask(id) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE_NAME}?id=eq.${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (editingTaskId === id) resetForm();
    setStatus("Task deleted.");
    await loadTasks();
  } catch (err) {
    setStatus(`Failed to delete task: ${err.message}`, true);
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

init();