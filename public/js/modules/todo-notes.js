const TODO_NOTES_KEY = "astroTodoNotes";

function todoDateKey(date = new Date()){
  const value = date instanceof Date ? date : new Date(date);
  if(Number.isNaN(value.getTime())){
    return new Date().toISOString().slice(0, 10);
  }
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function todoTimeKey(date = new Date()){
  const value = date instanceof Date ? date : new Date(date);
  if(Number.isNaN(value.getTime())){
    return "";
  }
  return `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
}

function readTodoNotes(){
  try{
    const notes = JSON.parse(localStorage.getItem(TODO_NOTES_KEY) || "[]");
    if(!Array.isArray(notes)){
      return [];
    }
    return notes.map(note => {
      const createdAt = Number(note.createdAt || Date.now());
      return {
        ...note,
        id: note.id || `${createdAt}-${Math.random().toString(36).slice(2)}`,
        taskDate: note.taskDate || todoDateKey(createdAt),
        taskTime: note.taskTime || "",
        completedAt: note.completedAt || null
      };
    });
  }catch(error){
    console.warn("Todo notes read failed", error);
    return [];
  }
}

function saveTodoNotes(notes){
  localStorage.setItem(TODO_NOTES_KEY, JSON.stringify(notes));
}

function escapeTodoHtml(value){
  return String(value || "").replace(/[&<>"']/g, char => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#039;"
  }[char]));
}

function getSelectedTodoDate(){
  const input = document.getElementById("todoDateFilter");
  const value = input?.value || todoDateKey();
  return value;
}

function ensureTodoDateDefaults(){
  const today = todoDateKey();
  const filter = document.getElementById("todoDateFilter");
  const addDate = document.getElementById("todoNoteDate");
  if(filter && !filter.value){
    filter.value = today;
  }
  if(addDate && !addDate.value){
    addDate.value = filter?.value || today;
  }
}

function renderTodoNotes(){
  const list = document.getElementById("todoNotesList");
  if(!list){
    return;
  }

  ensureTodoDateDefaults();
  const selectedDate = getSelectedTodoDate();
  const addDate = document.getElementById("todoNoteDate");
  if(addDate && document.activeElement !== addDate){
    addDate.value = selectedDate;
  }
  const notes = readTodoNotes();
  saveTodoNotes(notes);

  const visibleNotes = notes
    .filter(note => (note.taskDate || todoDateKey(note.createdAt)) === selectedDate)
    .sort((a, b) => {
      if(Boolean(a.done) !== Boolean(b.done)){
        return a.done ? 1 : -1;
      }
      const aTime = a.taskTime || "99:99";
      const bTime = b.taskTime || "99:99";
      if(aTime !== bTime){
        return aTime.localeCompare(bTime);
      }
      return Number(a.createdAt || 0) - Number(b.createdAt || 0);
    });

  if(!visibleNotes.length){
    list.innerHTML = `<div class="todo-empty">Is date ke liye abhi koi todo nahi hai.</div>`;
    return;
  }

  list.innerHTML = visibleNotes.map(note => `
    <label class="todo-note-row ${note.done ? "done" : ""}">
      <input type="checkbox" ${note.done ? "checked" : ""} onchange="toggleTodoNote('${note.id}')">
      <span class="todo-note-main">
        <strong>${escapeTodoHtml(note.text)}</strong>
        <small>${escapeTodoHtml(note.taskDate || selectedDate)}${note.taskTime ? ` | ${escapeTodoHtml(note.taskTime)}` : " | No time"}</small>
      </span>
      <button type="button" onclick="deleteTodoNote('${note.id}')">Delete</button>
    </label>
  `).join("");
}

function openTodoNotes(){
  const modal = document.getElementById("todoNotesModal");
  if(!modal){
    return;
  }
  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  ensureTodoDateDefaults();
  renderTodoNotes();
  setTimeout(() => document.getElementById("todoNoteInput")?.focus(), 50);
}

function closeTodoNotes(){
  document.getElementById("todoNotesModal")?.classList.add("hidden");
  document.body.style.overflow = "";
}

function handleTodoNotesBackdrop(event){
  if(event.target?.id === "todoNotesModal"){
    closeTodoNotes();
  }
}

function addTodoNoteFromForm(event){
  event.preventDefault();
  ensureTodoDateDefaults();
  const input = document.getElementById("todoNoteInput");
  const dateInput = document.getElementById("todoNoteDate");
  const timeInput = document.getElementById("todoNoteTime");
  const text = String(input?.value || "").trim();
  if(!text){
    notify("Todo text likhiye.", "warning");
    return;
  }

  const taskDate = dateInput?.value || getSelectedTodoDate();
  const taskTime = timeInput?.value || "";
  const notes = readTodoNotes();
  notes.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    text,
    taskDate,
    taskTime,
    done:false,
    createdAt:Date.now(),
    completedAt:null
  });
  saveTodoNotes(notes);
  const filter = document.getElementById("todoDateFilter");
  if(filter){
    filter.value = taskDate;
  }
  input.value = "";
  if(timeInput){
    timeInput.value = "";
  }
  renderTodoNotes();
  notify("Todo added.", "success");
}

function toggleTodoNote(id){
  const notes = readTodoNotes().map(note => {
    if(note.id !== id){
      return note;
    }
    const done = !note.done;
    return {
      ...note,
      done,
      completedAt: done ? Date.now() : null
    };
  });
  saveTodoNotes(notes);
  renderTodoNotes();
}

function deleteTodoNote(id){
  saveTodoNotes(readTodoNotes().filter(note => note.id !== id));
  renderTodoNotes();
}

function changeTodoDate(offsetDays){
  const filter = document.getElementById("todoDateFilter");
  const base = new Date(`${getSelectedTodoDate()}T00:00:00`);
  base.setDate(base.getDate() + offsetDays);
  if(filter){
    filter.value = todoDateKey(base);
  }
  const addDate = document.getElementById("todoNoteDate");
  if(addDate){
    addDate.value = filter?.value || todoDateKey(base);
  }
  renderTodoNotes();
}

function setTodoDateToday(){
  const today = todoDateKey();
  const filter = document.getElementById("todoDateFilter");
  const addDate = document.getElementById("todoNoteDate");
  if(filter){
    filter.value = today;
  }
  if(addDate){
    addDate.value = today;
  }
  renderTodoNotes();
}
