export function formatTime(dateString) {
  const now = new Date();
  const date = new Date(dateString);

  const diffMs = now - date;
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 10) return "just now";
  if (diffSeconds < 60) return `${diffSeconds} seconds ago`;
  if (diffMinutes < 60)
    return `${diffMinutes} minute${diffMinutes > 1 ? "s" : ""} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;

  return date.toLocaleDateString();
}

// dmSidebar.js
export function getDMSidebarHtml() {
  return `


  <div class="dm">
    <h3>Direct Messages</h3>

    <div class="dm-section">
      <h4 class="dm-title">Online</h4>
      <ul id="online-users"></ul>
    </div>

    <div class="dm-section">
      <h4 class="dm-title">Offline</h4>
      <ul id="offline-users"></ul>
    </div>
  </div>
  `;
}

export function getDM() {
  return `
  <div id="dm-sidebar" class="dm-sidebar">
    <h3>Direct Messages</h3>

    <div class="dm-section">
      <h4 class="dm-title">Online</h4>
      <ul id="online-side"></ul>
    </div>

    <div class="dm-section">
      <h4 class="dm-title">Offline</h4>
      <ul id="offline-side"></ul>
    </div>
  </div>
  `;
}

export function getInitials(name) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

import { navigateTo } from "../index.js";

export function showDMNotification(text, userId) {
  const notif = document.getElementById("dm-notification");
  if (!notif) return;

  notif.textContent = text;
  notif.classList.remove("hidden");

  notif.onclick = () => {
    navigateTo(`/dm/${userId}`);
    notif.classList.add("hidden");
  };

  clearTimeout(notif._timeout);
  notif._timeout = setTimeout(() => {
    notif.classList.add("hidden");
  }, 4000);
}

export function attachLogout() {
  document
    .getElementById("logout-btn")
    ?.addEventListener("click", async (e) => {
      e.preventDefault();

      const sessionID = localStorage.getItem("sessionID");

      await fetch("/api/logout", {
        method: "POST",
        headers: { Authorization: sessionID },
      });

      localStorage.removeItem("sessionID");
      navigateTo("/login");
    });
}
