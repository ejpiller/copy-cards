const root = document.documentElement;
const cardList = document.getElementById("cards");
const textArea = document.getElementById("textarea");
const createBtn = document.getElementById("create-btn");
const themeBtn = document.getElementById("theme-btn");
const helpBtn = document.getElementById("help-btn");
const helpDialog = document.getElementById("help-dialog");
const helpClose = document.getElementById("help-close");
const toast = document.getElementById("toast");

/* ---------- Theme ---------- */

function applyTheme(theme) {
  root.dataset.theme = theme;
  themeBtn.setAttribute(
    "aria-label",
    theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
  );
}

applyTheme(root.dataset.theme || "light");

themeBtn.addEventListener("click", () => {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
  try {
    localStorage.setItem("theme", next);
  } catch (e) {
    // Storage may be unavailable (private mode, file:// in some browsers).
  }
});

/* ---------- Help ---------- */

helpBtn.addEventListener("click", () => helpDialog.showModal());
helpClose.addEventListener("click", () => helpDialog.close());
// Close when clicking the backdrop.
helpDialog.addEventListener("click", (e) => {
  if (e.target === helpDialog) helpDialog.close();
});

/* ---------- Toast ---------- */

let toastTimer = null;

function showToast(message, action) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  if (action) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = action.label;
    btn.addEventListener("click", () => {
      action.onClick();
      hideToast();
    });
    toast.appendChild(btn);
  }
  toast.classList.add("visible");
  toastTimer = setTimeout(hideToast, action ? 5000 : 1500);
}

function hideToast() {
  toast.classList.remove("visible");
}

/* ---------- Cards ---------- */

function createCard() {
  const text = textArea.value.trim();
  if (text === "") {
    textArea.focus();
    return;
  }

  const card = document.createElement("div");
  card.className = "item card";
  card.tabIndex = 0;
  card.title = "Click to copy";

  const handle = document.createElement("button");
  handle.type = "button";
  handle.className = "card-handle";
  handle.setAttribute("aria-label", "Drag to reorder, or use the arrow keys");
  handle.innerHTML =
    '<svg viewBox="0 0 10 16" aria-hidden="true">' +
    '<circle cx="2" cy="2" r="1.5"/><circle cx="8" cy="2" r="1.5"/>' +
    '<circle cx="2" cy="8" r="1.5"/><circle cx="8" cy="8" r="1.5"/>' +
    '<circle cx="2" cy="14" r="1.5"/><circle cx="8" cy="14" r="1.5"/></svg>';

  const body = document.createElement("div");
  body.className = "card-text";
  body.textContent = text;

  const del = document.createElement("button");
  del.type = "button";
  del.className = "card-delete";
  del.setAttribute("aria-label", "Delete card");
  del.innerHTML = "&times;";

  const more = document.createElement("button");
  more.type = "button";
  more.className = "card-more";
  more.textContent = "Show more";

  card.append(handle, body, del, more);
  cardList.appendChild(card);
  updateClipping(card);

  textArea.value = "";
  textArea.focus();
}

// Clip a card if its text is taller than the max height, and show the toggle.
function updateClipping(card) {
  const body = card.querySelector(".card-text");
  if (card.classList.contains("expanded")) return;
  card.classList.add("clipped");
  const overflows = body.scrollHeight > body.clientHeight + 1;
  card.classList.toggle("clipped", overflows);
  card.classList.toggle("clippable", overflows);
}

function copyCard(card) {
  const text = card.querySelector(".card-text").textContent;
  navigator.clipboard.writeText(text).then(
    () => {
      card.classList.add("copied");
      setTimeout(() => card.classList.remove("copied"), 600);
      showToast("Copied to clipboard");
    },
    () => showToast("Couldn’t copy. Your browser blocked clipboard access.")
  );
}

function deleteCard(card) {
  const next = card.nextElementSibling;
  card.remove();
  showToast("Card deleted.", {
    label: "Undo",
    onClick: () => {
      if (next && next.parentNode === cardList) {
        cardList.insertBefore(card, next);
      } else {
        cardList.appendChild(card);
      }
      card.focus();
    },
  });
}

function toggleExpanded(card) {
  const expanded = card.classList.toggle("expanded");
  card.classList.toggle("clipped", !expanded);
  card.querySelector(".card-more").textContent = expanded ? "Show less" : "Show more";
}

createBtn.addEventListener("click", createCard);

textArea.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    createCard();
  }
});

// One delegated handler for all card clicks.
cardList.addEventListener("click", (e) => {
  const card = e.target.closest(".card");
  if (!card) return;
  if (e.target.closest(".card-delete")) return deleteCard(card);
  if (e.target.closest(".card-more")) return toggleExpanded(card);
  if (e.target.closest(".card-handle")) return;
  copyCard(card);
});

cardList.addEventListener("keydown", (e) => {
  const card = e.target.closest(".card");
  if (!card) return;

  // Arrow keys on the handle move the card.
  if (e.target.classList.contains("card-handle")) {
    if (e.key === "ArrowUp" && card.previousElementSibling) {
      e.preventDefault();
      cardList.insertBefore(card, card.previousElementSibling);
      e.target.focus();
    } else if (e.key === "ArrowDown" && card.nextElementSibling) {
      e.preventDefault();
      cardList.insertBefore(card.nextElementSibling, card);
      e.target.focus();
    }
    return;
  }

  // Enter or Space on the card itself copies it.
  if (e.target === card && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    copyCard(card);
  } else if (e.target === card && (e.key === "Delete" || e.key === "Backspace")) {
    e.preventDefault();
    deleteCard(card);
  }
});

/* ---------- Drag to reorder (mouse, pen, and touch) ---------- */

let drag = null;

cardList.addEventListener("pointerdown", (e) => {
  const handle = e.target.closest(".card-handle");
  if (!handle || e.button !== 0) return;
  e.preventDefault();
  const card = handle.closest(".card");
  handle.setPointerCapture(e.pointerId);
  drag = { card, handle, startY: e.clientY };
  card.classList.add("dragging");
  document.body.classList.add("is-dragging");
});

cardList.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const { card } = drag;
  let dy = e.clientY - drag.startY;

  // Swap with a neighbor once the dragged card's center passes the
  // neighbor's center. When the card moves in the DOM, shift the origin by
  // the same amount so it stays under the pointer.
  const center = (el) => el.offsetTop + el.offsetHeight / 2;
  for (;;) {
    const next = card.nextElementSibling;
    const prev = card.previousElementSibling;
    const visualCenter = center(card) + dy;
    const before = card.offsetTop;
    if (next && visualCenter > center(next)) {
      cardList.insertBefore(next, card);
    } else if (prev && visualCenter < center(prev)) {
      cardList.insertBefore(card, prev);
    } else {
      break;
    }
    drag.startY += card.offsetTop - before;
    dy = e.clientY - drag.startY;
  }
  card.style.transform = `translateY(${dy}px)`;
});

function endDrag() {
  if (!drag) return;
  drag.card.style.transform = "";
  drag.card.classList.remove("dragging");
  document.body.classList.remove("is-dragging");
  drag = null;
}

cardList.addEventListener("pointerup", endDrag);
cardList.addEventListener("pointercancel", endDrag);

/* ---------- Re-check clipping when the width changes ---------- */

let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    cardList.querySelectorAll(".card").forEach(updateClipping);
  }, 150);
});
