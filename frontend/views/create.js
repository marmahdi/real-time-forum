import AbstractView from "./AbstractView.js";
import { navigateTo } from "../index.js";
import {
  formatTime,
  showDMNotification,
  getInitials,
  attachLogout,
  getDMSidebarHtml,
  getDM,
} from "../utils/time.js";

export default class extends AbstractView {
  constructor() {
    super();
    this.setTitle("Create Post");

    this.categories = [
      "Art",
      "Information Technology",
      "Science",
      "Medical",
      "Engineering",
      "Law",
    ];
  }

  async getHtml() {
    return `
    <div class="container-create">

      <div class="header">
        <div class="back-button">
          <span class="back-arrow" id="back-arrow">⇠ <span id="back">Back</span></span>
        </div>

        <h1 class="page-title">Create Post</h1>

       <div class="header-buttons">
    <a href="/login" id="logout-btn" class="nav-btn logout-btn">
      <img src="./image/logout.png" id="create-logout">
      <span>Logout</span>
    </a>

    <a id="mobile-dm-btn" class="mobile-dm-btn">
      <img src="/image/dm.png" alt="dm">
    </a>
  </div>

        <div id="dm-notification" class="dm-notification hidden"></div>

      </div>

      <div class="content-wrapper">

        <div class="post-box">

          <div class="user-info">
            <div class="avatar-sm gradient-blue">Y</div>
            <div class="user-details">
              <div class="user-name">You</div>
              <div class="sharing-scope">Sharing with everyone</div>
            </div>
          </div>

          <input
            type="text"
            id="title"
            class="title-input"
            maxlength="40"
            placeholder="Give your post a title..."
          />

          <textarea
            id="body"
            class="post-input"
            maxlength="3000"
            placeholder="What's on your mind?"
          ></textarea>

          <div class="post-actions">
            <div class="char-count">
              <span id="char-current">0</span>/3000
            </div>

            <div id="error-msg" class="Cerror"></div>
          </div>

        </div>

        <div class="categories-box">

          <div class="categories-header">
            <span class="plus-icon">+</span>
            <span>Select Categories</span>
          </div>

          <div class="category-tags">
            ${this.categories
              .map(
                (cat) =>
                  `<div class="category-tag" data-value="${cat}">${cat}</div>`,
              )
              .join("")}
          </div>

        </div>
        ${getDM()}
     ${getDMSidebarHtml()}
      </div>

      <div class="share-button-wrapper">
        <button id="submit-btn" class="share-button">
          Share Post
        </button>
      </div>

    </div>
    `;
  }

  afterRender() {
    attachLogout();

    this.setupPresence();
    this.setupWebSocket();
    this.setupNavigation();
    this.setupPostCreation();

    const dmSidebar = document.getElementById("dm-sidebar");

    const mobileBtn = document.getElementById("mobile-dm-btn");

    // Toggle sidebar on mobile
    mobileBtn?.addEventListener("click", () => {
      if (!dmSidebar) return;
      dmSidebar.classList.toggle("active");
      dmSidebar.style.display = dmSidebar.classList.contains("active")
        ? "block"
        : "none";
    });

    // Hide sidebar when resizing to desktop
    function handleResize() {
      if (!dmSidebar) return;

      if (window.innerWidth > 900) {
        dmSidebar.classList.remove("active");
        dmSidebar.style.display = "block"; // ensure desktop shows it
      } else {
        dmSidebar.style.display = "none"; // hide by default on mobile
      }
    }

    window.addEventListener("resize", handleResize);
    handleResize(); // initial check
  }

  // ------------------------
  // Presence (SAME AS FEED)
  // ------------------------

  setupPresence() {
    this.loadUserPresence();

    setInterval(() => {
      this.loadUserPresence();
    }, 3000);

    // Both sidebars
    const desktopSidebar = document.querySelector(".container-create .dm");
    const mobileSidebar = document.querySelector("#dm-sidebar");

    function handleClick(e) {
      const userEl = e.target.closest(".dm-user");
      if (!userEl) return;
      const userId = userEl.dataset.userId;
      navigateTo(`/dm/${userId}`);
    }

    desktopSidebar?.addEventListener("click", handleClick);
    mobileSidebar?.addEventListener("click", handleClick);
  }

  async loadUserPresence() {
    const sessionID = localStorage.getItem("sessionID");
    if (!sessionID) return;

    const res = await fetch("/api/users", {
      headers: { Authorization: sessionID },
    });

    if (!res.ok) return;

    const users = await res.json();

    const desktopSidebar = document.querySelector(".container-create .dm");
    const mobileSidebar = document.querySelector("#dm-sidebar");

    if (!desktopSidebar && !mobileSidebar) return;

    const onlineLists = [
      desktopSidebar?.querySelector("#online-users"),
      mobileSidebar?.querySelector("#online-side"),
    ];

    const offlineLists = [
      desktopSidebar?.querySelector("#offline-users"),
      mobileSidebar?.querySelector("#offline-side"),
    ];

    // Clear previous users
    onlineLists.forEach((list) => {
      if (list) list.innerHTML = "";
    });
    offlineLists.forEach((list) => {
      if (list) list.innerHTML = "";
    });

    const myId = Number(localStorage.getItem("userID"));

    users.forEach((user) => {
      if (user.id === myId) return; // skip yourself

      const li = document.createElement("li");
      li.className = "dm-user";
      li.dataset.userId = user.id;

      const initials = getInitials(user.nickname);
      li.innerHTML = `
      <div class="avatar">${initials}</div>
      <span class="name">${user.nickname}</span>
    `;

      if (user.is_online) {
        onlineLists.forEach((list) => {
          if (list) list.appendChild(li.cloneNode(true));
        });
      } else {
        offlineLists.forEach((list) => {
          if (list) list.appendChild(li.cloneNode(true));
        });
      }
    });
  }

  // ------------------------
  // WebSocket (DM NOTIFICATIONS)
  // ------------------------

  setupWebSocket() {
    const socket = new WebSocket(
      `ws://localhost:3000/ws?session=${localStorage.getItem("sessionID")}`,
    );

    socket.onmessage = (e) => {
      const msg = JSON.parse(e.data);

      if (!msg.content || !msg.from) return;

      if (msg.from === Number(localStorage.getItem("userID"))) return;

      showDMNotification(`Message from ${msg.username}`, msg.from);
    };
  }

  // ------------------------
  // Navigation
  // ------------------------

  setupNavigation() {
    const backArrow = document.getElementById("back-arrow");

    backArrow?.addEventListener("click", () => {
      navigateTo("/feed");
    });
  }

  // ------------------------
  // Create Post Logic
  // ------------------------

  setupPostCreation() {
    const submitBtn = document.getElementById("submit-btn");
    const errorMsg = document.getElementById("error-msg");
    const textarea = document.getElementById("body");
    const titleInput = document.getElementById("title");
    const charCurrent = document.getElementById("char-current");

    const categoryTags = document.querySelectorAll(".category-tag");

    let selectedCategories = [];

    textarea.addEventListener("input", () => {
      charCurrent.textContent = textarea.value.length;
    });

    categoryTags.forEach((tag) => {
      tag.addEventListener("click", () => {
        const value = tag.dataset.value;

        tag.classList.toggle("selected");

        if (selectedCategories.includes(value)) {
          selectedCategories = selectedCategories.filter((c) => c !== value);
        } else {
          selectedCategories.push(value);
        }
      });
    });

    submitBtn.addEventListener("click", async () => {
      errorMsg.textContent = "";

      const title = titleInput.value.trim();
      const body = textarea.value.trim();

      if (!title) {
        errorMsg.textContent = "Title required";
        return;
      }

      if (!body) {
        errorMsg.textContent = "Body required";
        return;
      }

      if (selectedCategories.length === 0) {
        errorMsg.textContent = "Select category";
        return;
      }

      const sessionID = localStorage.getItem("sessionID");

      const res = await fetch("/api/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: sessionID,
        },
        body: JSON.stringify({
          title,
          body,
          categories: selectedCategories,
        }),
      });

      const json = await res.json();

      if (json.success) {
        navigateTo("/feed");
      } else {
        errorMsg.textContent = json.message;
      }
    });
  }
}
