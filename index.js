checkSession();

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
