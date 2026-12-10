/* Tarotify — interações locais, sem bibliotecas ou chamadas de rede. */
"use strict";

const menuButton = document.querySelector(".menu-toggle");
const mobileMenu = document.querySelector("#mobile-menu");
function closeMenu() {
  mobileMenu.hidden = true;
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Abrir menu");
}
menuButton?.addEventListener("click", () => {
  const open = menuButton.getAttribute("aria-expanded") !== "true";
  mobileMenu.hidden = !open;
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
});
mobileMenu?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !mobileMenu.hidden) {
    closeMenu();
    menuButton.focus();
  }
});
window.addEventListener("resize", () => { if (window.innerWidth > 850) closeMenu(); });

const normalize = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
document.querySelectorAll(".catalog").forEach((catalog) => {
  let category = "todas";
  const cards = [...catalog.querySelectorAll(".service-card")];
  const tabs = [...catalog.querySelectorAll(".filter-tabs button")];
  const input = catalog.querySelector(".search-input input");
  const empty = document.createElement("div");
  empty.className = "empty-state";
  empty.hidden = true;
  empty.innerHTML = '<h3>Nenhuma leitura encontrada</h3><p>Experimente outro termo ou explore todas as consultas.</p><button class="button button-outline" type="button">Limpar filtros</button>';
  catalog.append(empty);
  const count = document.createElement("p");
  count.className = "sr-only";
  count.setAttribute("role", "status");
  catalog.append(count);
  let clear;
  if (input) {
    clear = document.createElement("button");
    clear.type = "button";
    clear.setAttribute("aria-label", "Limpar busca");
    clear.textContent = "×";
    clear.hidden = true;
    input.parentElement.append(clear);
    clear.addEventListener("click", () => { input.value = ""; filter(); input.focus(); });
    input.addEventListener("input", filter);
  }
  function filter() {
    const query = normalize(input?.value || "");
    let visible = 0;
    cards.forEach((card) => {
      const text = card.querySelector("h3").textContent + " " + card.querySelector(".service-content > p").textContent;
      const show = (category === "todas" || card.dataset.category === category) && normalize(text).includes(query);
      card.hidden = !show;
      if (show) visible++;
    });
    empty.hidden = visible > 0;
    count.textContent = `${visible} consultas encontradas.`;
    if (clear) clear.hidden = !input.value;
  }
  tabs.forEach((tab, index) => tab.addEventListener("click", () => {
    category = ["todas", "avulsas", "especiais"][index];
    tabs.forEach((button) => button.setAttribute("aria-pressed", String(button === tab)));
    filter();
  }));
  empty.querySelector("button").addEventListener("click", () => {
    if (input) input.value = "";
    tabs[0].click();
    input?.focus();
  });
});

let noticeTimer;
function notify(message) {
  const notice = document.querySelector(".html-notice");
  window.clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.hidden = false;
  noticeTimer = window.setTimeout(() => { notice.hidden = true; }, 5500);
}
async function copyText(text) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard indisponível");
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const input = document.createElement("textarea");
    input.value = text;
    input.style.cssText = "position:fixed;left:-10000px;top:0";
    document.body.append(input);
    input.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch { /* Fallback manual abaixo. */ }
    input.remove();
    if (copied) return true;
    const dialog = document.createElement("dialog");
    dialog.className = "copy-dialog";
    dialog.setAttribute("aria-label", "Copiar mensagem manualmente");
    const title = document.createElement("h3");
    title.textContent = "Copie sua mensagem";
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.readOnly = true;
    textArea.setAttribute("aria-label", "Texto para copiar");
    const close = document.createElement("button");
    close.className = "button button-outline";
    close.textContent = "Fechar";
    close.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => dialog.remove());
    dialog.append(title, textArea, close);
    document.body.append(dialog);
    dialog.showModal();
    textArea.select();
    return false;
  }
}
document.querySelectorAll("[data-copy]").forEach((button) => button.addEventListener("click", async () => {
  if (await copyText(button.dataset.copy)) notify("Mensagem copiada! Cole na conversa pelo Instagram.");
}));
document.querySelectorAll("[data-share]").forEach((button) => button.addEventListener("click", async () => {
  const local = location.protocol === "file:" || ["localhost", "127.0.0.1"].includes(location.hostname);
  const text = button.dataset.share;
  const url = local ? "https://www.instagram.com/tarotify__/" : location.href;
  try {
    if (navigator.share && !local) await navigator.share({ title: document.title, text, url });
    else if (await copyText(`${text}\n${url}`)) notify("Mensagem e link copiados!");
  } catch (error) {
    if (error.name !== "AbortError") notify("Não foi possível compartilhar. Tente copiar a mensagem.");
  }
}));
