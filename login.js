// Login page
const password = document.querySelector("#password");
const toggle = document.querySelector("#toggle-password");

toggle.addEventListener("click", () => {
  const hidden = password.type === "password";
  password.type = hidden ? "text" : "password";
  toggle.textContent = hidden ? "Скрыть пароль" : "Показать пароль";
});

const form = document.querySelector("#login");

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.querySelector("#email").value;
  const password = document.querySelector("#password").value;

  try {
    const { error } = await client.auth.signInWithPassword({ email, password });

    if (error) {
      alert(`Не удалось войти: ${error.message}`);
      return;
    }

    window.location.href = "./index.html";
  } catch (error) {
    console.error("Ошибка подключения", error);
    alert("Не удалось подключиться. Проверьте интернет");
  }
});
