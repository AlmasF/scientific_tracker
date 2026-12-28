const project = document.querySelector("#project");
const projectTitle = document.querySelector("#project-title");
const editor = document.querySelector("#draft");
const counter = document.querySelector("#word-count");
const savedIndicator = document.querySelector("#saved-indicator");
const saveBtn = document.querySelector("#save-btn");
// Новый ключ: старое значение "[object Object]" под прежним ключом не трогаем
const DRAFT_KEY = "scientific-tracker:draft:v2";
// Работа с датами
const goBackDateBtn = document.querySelector("#go-back-date");
const goForwardDateBtn = document.querySelector("#go-forward-date");
const currentDateInput = document.querySelector("#current-date");
const daysList = document.querySelector("#days-list");
const DAYS_LIMIT = 60;
const WORD_GOAL = 750;

// Дата в формате YYYY-MM-DD по локальному времени
function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function shiftDate(dateString, days) {
  const [y, m, d] = dateString.split("-").map(Number);
  return formatDate(new Date(y, m - 1, d + days));
}

const todayString = formatDate(new Date());
let unsavedEditorText = editor.value;
let isSaving = false;
let activeProjectId = null;
let activeDate = null;
let isLoading = false;
let daysRequestId = 0;

function updateControls() {
  const busy = isLoading || isSaving;
  project.disabled = busy;
  currentDateInput.disabled = busy || activeProjectId === null;
  goBackDateBtn.disabled = busy || activeProjectId === null;
  goForwardDateBtn.disabled =
    busy || activeProjectId === null || currentDateInput.value >= todayString;
  editor.disabled = isLoading || activeProjectId === null;
  saveBtn.disabled = busy || activeProjectId === null;
}

// Список дат с записями выбранного проекта
async function loadDaysFromServer(projectId) {
  const { data, error } = await client
    .from("writing_entries")
    .select("writing_date, word_count")
    .eq("project_id", projectId)
    .neq("content", "")
    .order("writing_date", { ascending: false })
    .limit(DAYS_LIMIT);

  if (error) throw error;

  return data.map((row) => ({
    date: row.writing_date,
    wordCount: row.word_count,
  }));
}

function renderDays(days) {
  daysList.replaceChildren(
    ...days.map(({ date, wordCount }) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.date = date;
      const goalMark = wordCount >= WORD_GOAL ? " ✓" : "";
      button.textContent = `${date} · ${wordCount}${goalMark}`;
      if (date === activeDate) button.setAttribute("aria-current", "date");
      item.append(button);
      return item;
    }),
  );
}

async function refreshDays() {
  const projectId = activeProjectId;
  const requestId = ++daysRequestId;

  try {
    const days = await loadDaysFromServer(projectId);
    if (requestId === daysRequestId && projectId === activeProjectId) {
      renderDays(days);
    }
  } catch (error) {
    console.error("Не удалось загрузить список дней", error);
  }
}

function readDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    return draft && typeof draft.text === "string" ? draft : null;
  } catch {
    return null;
  }
}

async function init() {
  updateControls();
  if (!(await checkSession())) return;

  currentDateInput.value = todayString;
  currentDateInput.max = todayString;
  counter.textContent = String(countWords(editor.value));
  await loadProjectsFromServer();
}
// Получение текста из сервера
async function loadTextFromServer(projectId, date) {
  const { data, error } = await client
    .from("writing_entries")
    .select("content, project_id, writing_date")
    .eq("project_id", projectId)
    .eq("writing_date", date)
    .maybeSingle();

  if (error) throw error;

  return data;
}

// Заполнение проектов
async function loadProjectsFromServer() {
  try {
    const { data, error } = await client.from("projects").select();

    if (error) throw error;

    project.replaceChildren();
    data?.forEach((p) => {
      const option = document.createElement("option");
      option.value = p.id;
      option.innerText = p.title;
      project.append(option);
    });

    if (!project.options.length) {
      projectTitle.textContent = "Нет проектов";
      return;
    }

    // Открываем проект и дату черновика, чтобы не потерять его при выборе первого проекта
    const draft = readDraft();
    if (
      draft &&
      [...project.options].some((o) => o.value === draft.projectId)
    ) {
      project.value = draft.projectId;
      if (/^\d{4}-\d{2}-\d{2}$/.test(draft.date) && draft.date <= todayString) {
        currentDateInput.value = draft.date;
      }
    }

    await handleProjectSelect();
  } catch (error) {
    alert(
      "Не удалось загрузить проекты с сервера. Обновите страницу: " +
        JSON.stringify(error),
    );
    console.error(error);
  }
}

function markActiveDay() {
  daysList.querySelectorAll("button").forEach((button) => {
    if (button.dataset.date === activeDate) {
      button.setAttribute("aria-current", "date");
    } else {
      button.removeAttribute("aria-current");
    }
  });
}

// Перехват событий по выбору проекта или даты
async function handleProjectSelect() {
  if (isLoading || isSaving) return;

  const projectId = project.value;
  const date = currentDateInput.value;

  if (activeProjectId !== null) {
    const isDateValid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= todayString;

    if (
      !isDateValid ||
      (projectId === activeProjectId && date === activeDate)
    ) {
      currentDateInput.value = activeDate;
      updateControls();
      return;
    }

    if (unsavedEditorText !== editor.value) {
      project.value = activeProjectId;
      currentDateInput.value = activeDate;
      updateControls();
      alert("Ваш черновик будет перезаписан! Сохраните");
      return;
    }
  }

  isLoading = true;
  updateControls();
  projectTitle.textContent = "Загрузка...";

  try {
    const data = await loadTextFromServer(projectId, date);
    const serverText = data?.content ?? "";
    const isProjectChanged = projectId !== activeProjectId;

    unsavedEditorText = serverText;
    editor.value = serverText;
    activeProjectId = projectId;
    activeDate = date;
    projectTitle.textContent =
      project.selectedOptions[0]?.textContent.trim() ?? "";

    const draft = readDraft();
    if (
      draft &&
      draft.projectId === projectId &&
      draft.date === date &&
      draft.text !== serverText &&
      confirm("Найден несохранённый черновик. Восстановить его?")
    ) {
      editor.value = draft.text;
    }

    isLoading = false;
    updateControls();
    editorUpdateHandler();

    if (isProjectChanged) {
      daysList.replaceChildren();
      refreshDays();
    } else {
      markActiveDay();
    }
  } catch (error) {
    console.error(error);
    isLoading = false;

    if (confirm("Не удалось загрузить текст. Повторить загрузку?")) {
      return handleProjectSelect();
    }

    // Текст в редакторе не трогаем, возвращаем выбор к последней загруженной записи
    if (activeProjectId !== null) {
      project.value = activeProjectId;
      currentDateInput.value = activeDate;
      projectTitle.textContent =
        project.selectedOptions[0]?.textContent.trim() ?? "";
    } else {
      projectTitle.textContent = "Ошибка загрузки. Выберите проект ещё раз";
    }
    updateControls();
  }
}

// Сохранение текста на сайте
async function saveTextToServer() {
  if (isSaving || isLoading || activeProjectId === null) return;

  const text = editor.value;
  const projectId = activeProjectId;
  const date = activeDate;

  try {
    isSaving = true;
    updateControls();
    saveBtn.textContent = "Сохраняется...";

    const { error } = await client.from("writing_entries").upsert(
      {
        content: text,
        writing_date: date,
        project_id: projectId,
      },
      { onConflict: "user_id,project_id,writing_date" },
    );

    if (error) throw error;

    unsavedEditorText = text;
    refreshDays();
  } catch (error) {
    alert("Не удалось сохранить текст. Попробуйте еще раз");
    console.error(error);
  } finally {
    isSaving = false;
    updateControls();
    saveBtn.textContent = "Сохранить";
    editorUpdateHandler();
  }
}

function countWords(text) {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function editorUpdateHandler() {
  counter.textContent = String(countWords(editor.value));
  if (isLoading || activeProjectId === null) return;

  if (editor.value !== unsavedEditorText) {
    savedIndicator.textContent = "Не сохранено (!)";
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        projectId: activeProjectId,
        date: activeDate,
        text: editor.value,
      }),
    );
  } else {
    savedIndicator.textContent = "Сохранено (V)";
    localStorage.removeItem(DRAFT_KEY);
  }
}

editor.addEventListener("input", editorUpdateHandler);
project.addEventListener("change", handleProjectSelect);
currentDateInput.addEventListener("change", handleProjectSelect);
goBackDateBtn.addEventListener("click", () => {
  currentDateInput.value = shiftDate(activeDate, -1);
  handleProjectSelect();
});
goForwardDateBtn.addEventListener("click", () => {
  currentDateInput.value = shiftDate(activeDate, 1);
  handleProjectSelect();
});
daysList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-date]");
  if (!button || isLoading || isSaving) return;

  currentDateInput.value = button.dataset.date;
  handleProjectSelect();
});
saveBtn.addEventListener("click", saveTextToServer);
// CTRL+S handler
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.code === "KeyS") {
    event.preventDefault();

    if (!event.repeat) {
      saveTextToServer();
    }
  }
});

document.querySelector("#logout-btn").addEventListener("click", async () => {
  if (isSaving || isLoading) return;

  if (
    editor.value !== unsavedEditorText &&
    !confirm("Текст не сохранён в базе. Выйти?")
  )
    return;

  try {
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) throw error;

    window.location.replace("./login.html");
  } catch (error) {
    console.error(error);
    alert("Не удалось выйти. Попробуйте ещё раз.");
  }
});

init();
