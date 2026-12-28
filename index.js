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
const today = new Date();
const year = today.getFullYear();
const month = String(today.getMonth() + 1).padStart(2, 0);
const day = String(today.getDate()).padStart(2, 0);
let unsavedEditorText = editor.value;
let isSaving = false;
let activeProjectId = null;
let isLoading = false;

function updateControls() {
  project.disabled = isLoading || isSaving;
  editor.disabled = isLoading || activeProjectId === null;
  saveBtn.disabled = isLoading || isSaving || activeProjectId === null;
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

  currentDateInput.value = `${year}-${month}-${day}`;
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

    // Открываем проект черновика, чтобы не потерять его при выборе первого проекта
    const draft = readDraft();
    if (draft && [...project.options].some((o) => o.value === draft.projectId)) {
      project.value = draft.projectId;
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

// Перехват событий по выбору проекта
async function handleProjectSelect() {
  if (isLoading || isSaving) return;

  const projectId = project.value;
  const date = currentDateInput.value;

  if (activeProjectId !== null) {
    if (projectId === activeProjectId) return;

    if (unsavedEditorText !== editor.value) {
      project.value = activeProjectId;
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

    unsavedEditorText = serverText;
    editor.value = serverText;
    activeProjectId = projectId;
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
  } catch (error) {
    console.error(error);
    isLoading = false;

    if (confirm("Не удалось загрузить текст. Повторить загрузку?")) {
      return handleProjectSelect();
    }

    // Текст в редакторе не трогаем, возвращаем выбор к последнему загруженному проекту
    if (activeProjectId !== null) {
      project.value = activeProjectId;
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
  const date = currentDateInput.value;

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
        date: currentDateInput.value,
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

init();
