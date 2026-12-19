checkSession();

const project = document.querySelector("#project");
const projectTitle = document.querySelector("#project-title");
const editor = document.querySelector("#draft");
const counter = document.querySelector("#word-count");
const DRAFT_KEY = "scientific-tracker:draft";

function countWords(text) {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

editor.addEventListener("input", () => {
  counter.textContent = String(countWords(editor.value));
});

editor.addEventListener("input", () => {
  localStorage.setItem(DRAFT_KEY, editor.value);
  counter.textContent = String(countWords(editor.value));
});

editor.value = localStorage.getItem(DRAFT_KEY);
counter.textContent = String(countWords(editor.value));

function showProjectTitle() {
  projectTitle.textContent =
    project.selectedOptions[0]?.textContent.trim() ?? "";
}

project.addEventListener("change", showProjectTitle);
showProjectTitle();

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

    showProjectTitle();
  } catch (error) {
    alert("Не удалось загрузить проекты с сервера");
    console.error(error);
  }
}

loadProjectsFromServer();

// Работа с датами
const goBackDateBtn = document.querySelector("#go-back-date");
const goForwardDateBtn = document.querySelector("#go-forward-date");
const currentDateInput = document.querySelector("#current-date");

const today = new Date();
const year = today.getFullYear();
const month = String(today.getMonth() + 1).padStart(2, 0);
const day = String(today.getDate()).padStart(2, 0);

currentDateInput.value = `${year}-${month}-${day}`;

function getNextDate(date) {}
function getPrevDate() {}
