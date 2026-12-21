"use strict";

const PRIORITIES = ["low", "normal", "high"];

function makeTask(title, priority, due, now) {
  const clean = String(title || "").trim().slice(0, 120);
  if (!clean) return null;
  return {
    id: (now || Date.now()) + "-" + Math.random().toString(36).slice(2, 8),
    title: clean,
    priority: PRIORITIES.includes(priority) ? priority : "normal",
    due: /^\d{4}-\d{2}-\d{2}$/.test(due || "") ? due : "",
    done: false,
    createdAt: now || Date.now(),
  };
}

function filterTasks(tasks, filter, query) {
  const q = String(query || "").trim().toLowerCase();
  return tasks.filter((t) => {
    if (filter === "active" && t.done) return false;
    if (filter === "done" && !t.done) return false;
    if (q && !t.title.toLowerCase().includes(q)) return false;
    return true;
  });
}

function sortTasks(tasks) {
  const rank = { high: 0, normal: 1, low: 2 };
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (rank[a.priority] !== rank[b.priority]) return rank[a.priority] - rank[b.priority];
    if (a.due && b.due && a.due !== b.due) return a.due < b.due ? -1 : 1;
    if (a.due && !b.due) return -1;
    if (!a.due && b.due) return 1;
    return a.createdAt - b.createdAt;
  });
}

function taskStats(tasks, today) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  const overdue = tasks.filter((t) => !t.done && t.due && today && t.due < today).length;
  return { total, done, active: total - done, overdue, percent: total ? Math.round((done / total) * 100) : 0 };
}

function summaryText(tasks) {
  const s = taskStats(tasks, "");
  const lines = ["Todo List — " + s.done + "/" + s.total + " done (" + s.percent + "%)"];
  for (const t of sortTasks(tasks)) {
    lines.push((t.done ? "[x] " : "[ ] ") + t.title + " (" + t.priority + (t.due ? ", due " + t.due : "") + ")");
  }
  return lines.join("\n");
}

if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  const KEY = "todo-list-tasks-v1";
  let tasks = [];
  try { tasks = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { tasks = []; }
  if (!Array.isArray(tasks)) tasks = [];
  let filter = "all";

  const todayStr = () => {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(tasks)); } catch (e) {} };

  function render() {
    const today = todayStr();
    const s = taskStats(tasks, today);
    $("statsText").textContent = s.total
      ? s.done + " of " + s.total + " done (" + s.percent + "%) · " + s.active + " active" + (s.overdue ? " · " + s.overdue + " overdue" : "")
      : "No tasks yet.";
    $("progressBar").style.width = s.percent + "%";
    for (const [id, name] of [["filterAll", "all"], ["filterActive", "active"], ["filterDone", "done"]]) {
      $(id).classList.toggle("active", filter === name);
    }
    const visible = sortTasks(filterTasks(tasks, filter, $("searchInput").value));
    const list = $("taskList");
    list.textContent = "";
    for (const t of visible) {
      const li = document.createElement("li");
      if (t.done) li.className = "done";
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = t.done;
      box.addEventListener("change", () => { t.done = box.checked; save(); render(); });
      const title = document.createElement("span");
      title.className = "title";
      title.textContent = t.title;
      const badge = document.createElement("span");
      badge.className = "badge " + t.priority;
      badge.textContent = t.priority;
      li.append(box, title, badge);
      if (t.due) {
        const due = document.createElement("span");
        due.className = "due" + (!t.done && t.due < today ? " overdue" : "");
        due.textContent = t.due;
        li.append(due);
      }
      const del = document.createElement("button");
      del.type = "button";
      del.className = "del";
      del.textContent = "✕";
      del.setAttribute("aria-label", "Delete " + t.title);
      del.addEventListener("click", () => { tasks = tasks.filter((x) => x.id !== t.id); save(); render(); });
      li.append(del);
      list.append(li);
    }
    $("emptyText").textContent = visible.length ? "" : (tasks.length ? "Nothing matches this filter." : "Add your first task above, or load the samples.");
  }

  $("addForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const task = makeTask($("taskInput").value, $("prioritySelect").value, $("dueInput").value);
    if (!task) { $("taskInput").focus(); return; }
    tasks.push(task);
    $("taskInput").value = "";
    $("dueInput").value = "";
    save(); render();
    $("taskInput").focus();
  });
  $("filterAll").addEventListener("click", () => { filter = "all"; render(); });
  $("filterActive").addEventListener("click", () => { filter = "active"; render(); });
  $("filterDone").addEventListener("click", () => { filter = "done"; render(); });
  $("searchInput").addEventListener("input", render);
  $("sampleBtn").addEventListener("click", () => {
    const today = todayStr();
    const samples = [
      makeTask("Review TOEIC bug list", "high", today),
      makeTask("Publish today's GitHub project", "normal", today),
      makeTask("Plan the weekend", "low", ""),
    ].filter(Boolean);
    tasks = tasks.concat(samples);
    save(); render();
  });
  $("clearDoneBtn").addEventListener("click", () => { tasks = tasks.filter((t) => !t.done); save(); render(); });
  $("copyBtn").addEventListener("click", async () => {
    if (!tasks.length) { $("copyText").textContent = "Nothing to copy yet."; return; }
    try {
      await navigator.clipboard.writeText(summaryText(tasks));
      $("copyText").textContent = "Summary copied.";
    } catch (e) {
      $("copyText").textContent = "Copy blocked by the browser.";
    }
  });
  render();
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { makeTask, filterTasks, sortTasks, taskStats, summaryText };
}
