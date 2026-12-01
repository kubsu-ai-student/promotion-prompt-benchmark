"use strict";

const form = document.querySelector("#project-form");
const type = form.elements.namedItem("type");
const custom = form.elements.namedItem("customType");
const result = document.querySelector("#result");
const panel = document.querySelector("#result-panel");
const copy = document.querySelector("#copy");
const download = document.querySelector("#download");
const status = document.querySelector("#status");
const description = form.elements.namedItem("description");
const labels = {
  name: "Название проекта", type: "Тип проекта", description: "Описание проекта",
  geography: "География продвижения", audience: "Целевая аудитория", goal: "Цель продвижения",
  deadline: "Срок достижения цели", budget: "Бюджет", hours: "Доступное рабочее время",
  resources: "Команда и ресурсы", channels: "Доступные каналы продвижения",
  constraints: "Ограничения и запреты", extra: "Дополнительные сведения"
};
const example = {
  name: "Городские истории", type: "Общественная инициатива",
  description: "Волонтёры организуют бесплатные прогулки по паркам и рассказывают об истории района.",
  geography: "Один район Краснодара", audience: "Взрослые жители района, интересующиеся его историей",
  goal: "20 уникальных новых участников, фактически пришедших на прогулки", deadline: "4 недели",
  budget: "0 ₽", hours: "До 3 часов в неделю на продвижение",
  resources: "Два волонтёра, две прогулки по 12 мест и готовая форма записи",
  channels: "Страница инициативы и районная библиотека после согласования",
  constraints: "Без платной рекламы и рассылок по чужим контактам",
  extra: "Доля записавшихся, которые приходят, пока неизвестна."
};

function value(name) {
  return form.elements.namedItem(name).value.trim();
}

function syncType() {
  const active = type.value === "custom";
  document.querySelector("#custom-wrap").hidden = !active;
  custom.disabled = !active;
}

function discardResult() {
  if (!result.value) return;
  showResult("", "Бриф изменён. Сформируйте промпт заново.");
}

function showResult(text, message) {
  result.value = text;
  copy.disabled = download.disabled = !text;
  status.textContent = message;
}

type.addEventListener("change", syncType);
form.addEventListener("input", () => {
  description.setCustomValidity("");
  discardResult();
});
form.addEventListener("change", discardResult);
form.addEventListener("reset", () => {
  description.setCustomValidity("");
  showResult("", "Форма очищена.");
  queueMicrotask(syncType);
});

document.querySelector("#example").addEventListener("click", () => {
  custom.value = "";
  for (const [name, content] of Object.entries(example)) {
    form.elements.namedItem(name).value = content;
  }
  description.setCustomValidity("");
  syncType();
  showResult("", "Пример заполнен. Теперь сформируйте промпт.");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!value("description")) {
    description.setCustomValidity("Добавьте описание проекта.");
    description.reportValidity();
    return;
  }
  const lines = Object.entries(labels).flatMap(([name, label]) => {
    const content = name === "type" && type.value === "custom" ? value("customType") : value(name);
    return content ? [label + ": " + content] : [];
  });
  const separator = PROMPT_V4.endsWith("\n") ? "\n" : "\n\n";
  showResult(PROMPT_V4 + separator + "Описание ниши\n" + lines.join("\n"), "Промпт готов.");
  result.focus({preventScroll: true});
  if (matchMedia("(max-width: 850px)").matches) panel.scrollIntoView({block: "start"});
});

copy.addEventListener("click", async () => {
  if (!result.value) return;
  try {
    await navigator.clipboard.writeText(result.value);
    status.textContent = "Промпт скопирован.";
  } catch {
    result.focus();
    result.select();
    const copied = typeof document.execCommand === "function" && document.execCommand("copy");
    status.textContent = copied ? "Промпт скопирован." : "Текст выделен. Скопируйте его с клавиатуры или скачайте TXT.";
  }
});

download.addEventListener("click", () => {
  if (!result.value) return;
  const file = new Blob(["\uFEFF", result.value, "\n"], {type: "text/plain;charset=utf-8"});
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "strategy-prompt-v4.txt";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status.textContent = "TXT подготовлен к скачиванию.";
});

syncType();
