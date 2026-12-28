// Supabase
const client = supabase.createClient(
  "https://mlrrsscbudnyhlsxgchr.supabase.co",
  "sb_publishable_-UKR59C4Nd4mgFw0g5XCyg_1rG95ekg",
);

async function checkSession() {
  try {
    const { data, error } = await client.auth.getSession();

    if (error) {
      console.error("Ошибка проверки сессии:", error);
      alert("Не удалось проверить вход. Попробуйте обновить страницу");
      return false;
    }

    if (!data.session) {
      window.location.replace("./login.html");
      return false;
    }

    return true;
  } catch (error) {
    console.error("Ошибка проверки сессии: ", error);
    alert("Не удалось проверить вход. Попробуйте обновить страницу");
    return false;
  }
}
