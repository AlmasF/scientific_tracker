const form = document.querySelector("#recovery-form");
const passwordInput = document.querySelector("#new-password");
const submitButton = form.querySelector('button[type="submit"]');
const status = document.querySelector("#recovery-status");
let recoveryReady = false;
let submitting = false;

client.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY" && session) {
    recoveryReady = true;
    submitButton.disabled = submitting;
    status.textContent = "Введите новый пароль.";
  } else if (event === "SIGNED_OUT") {
    recoveryReady = false;
    submitButton.disabled = true;
    status.textContent = "Сессия завершена. Запросите новое письмо.";
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!recoveryReady || submitting) return;

  submitting = true;
  submitButton.disabled = true;
  status.textContent = "Сохраняем новый пароль...";
  try {
    const { error } = await client.auth.updateUser({
      password: passwordInput.value,
    });

    if (error) {
      status.textContent = `Не удалось изменить пароль: ${error.message}`;
      return;
    }

    recoveryReady = false;
    passwordInput.value = "";
    status.textContent = "Пароль изменён. Теперь можно перейти ко входу.";
  } catch (error) {
    status.textContent =
      "Не удалось изменить пароль. Проверьте подключение и попробуйте ещё раз.";
  } finally {
    submitting = false;
    submitButton.disabled = !recoveryReady;
  }
});