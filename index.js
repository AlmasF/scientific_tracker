const project = document.querySelector("#project");
const projectTitle = document.querySelector("#project-title");
const editor = document.querySelector("#draft");
const counter = document.querySelector("#word-count");
const savedIndicator = document.querySelector("#saved-indicator");
const saveBtn = document.querySelector("#save-btn");
const DRAFT_KEY = "scientific-tracker:draft";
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
let savingProjectId = null;
let savingDate = null;

async function init() {
  await checkSession();
  editor.value = localStorage.getItem(DRAFT_KEY);
  counter.textContent = String(countWords(editor.value));

  currentDateInput.value = `${year}-${month}-${day}`;
  await loadProjectsFromServer();
  await editorUpdateHandler();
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

    data?.forEach((p) => {
      const option = document.createElement("option");
      option.value = p.id;
      option.innerText = p.title;
      project.append(option);
    });

    await handleProjectSelect();
  } catch (error) {
    alert("Не удалось загрузить проекты с сервера: " + JSON.stringify(error));
    console.error(error);
  }
}

// Перехват событий по выбору проекта
async function handleProjectSelect() {
  if (unsavedEditorText !== editor.value) {
    project.value = activeProjectId;
    alert("Ваш черновик будет перезаписан! Сохраните");
    return;
  }

  try {
    projectTitle.textContent = "Загрузка...";
    editor.disabled = true;
    const data = await loadTextFromServer(
      project.value,
      currentDateInput.value,
    );

    if (
      project.selectedOptions[0]?.value !== data?.project_id ||
      currentDateInput.value !== data?.writing_date
    ) {
      throw new Error("Гонка запросов");
    }

    editor.value = data?.content || "";
    projectTitle.textContent =
      project.selectedOptions[0]?.textContent.trim() ?? "";

    unsavedEditorText = editor.value;
    editorUpdateHandler();
    editor.disabled = false;
  } catch (error) {
    console.error(error);
    alert("Ошибка загрузки текста. Обновите страницу");
  }
}

// Сохранение текста на сайте
async function saveTextToServer() {
  if (isSaving) return;

  try {
    isSaving = true;
    saveBtn.disabled = true;
    saveBtn.textContent = "Сохраняется...";

    const text = editor.value;
    const projectId = project.value;
    const date = currentDateInput.value;

    const { error } = await client.from("writing_entries").upsert(
      {
        content: editor.value,
        writing_date: currentDateInput.value,
        project_id: project.selectedOptions[0]?.value.trim(),
      },
      { onConflict: "user_id,project_id,writing_date" },
    );

    if (error) throw error;

    if (project.value === projectId && currentDateInput.value === date) {
      unsavedEditorText = text;
      savedIndicator.textContent =
        editor.value === text ? "Сохранено (V)" : "Не сохранено (!)";
    }
  } catch (error) {
    alert("Не удалось сохранить текст. Попробуйте еще раз");
    console.error(error);
  } finally {
    isSaving = false;
    saveBtn.disabled = false;
    saveBtn.textContent = "Сохранить";
  }
}

function countWords(text) {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function editorUpdateHandler() {
  counter.textContent = String(countWords(editor.value));
  localStorage.setItem(DRAFT_KEY, {
    projectId: project.value,
    date: currentDateInput.value,
    text: editor.value,
  });
  counter.textContent = String(countWords(editor.value));
  if (editor.value !== unsavedEditorText) {
    savedIndicator.textContent = "Не сохранено (!)";
  } else {
    savedIndicator.textContent = "Сохранено (V)";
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
