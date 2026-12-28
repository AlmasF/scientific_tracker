const form = document.querySelector("#forgot-password-form");
const emailInput = document.querySelector("#email");
const submitButton = form.querySelector('button[type="submit"]');
const status = document.querySelector("#forgot-password-status");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitButton.disabled) return;

  submitButton.disabled = true;
  status.textContent = "Отправляем запрос...";
  try {
    const { error } = await client.auth.resetPasswordForEmail(emailInput.value.trim(), {
      redirectTo: new URL("./recovery.html", window.location.href).href,
    });

    if (error) {
      status.textContent = `Не удалось отправить запрос: ${error.message}`;
      return;
    }
    status.textContent =
      "Если аккаунт с таким email существует, проверьте почту и папку «Спам».";
  } catch (error) {
    status.textContent =
      "Не удалось отправить запрос. Проверьте подключение и попробуйте ещё раз.";
  } finally {
    submitButton.disabled = false;
  }
});

submitButton.disabled = false;
