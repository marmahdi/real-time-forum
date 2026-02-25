import AbstractView from "./AbstractView.js";
import { navigateTo } from "../index.js";
import {
  formatTime,
  showDMNotification,
  getInitials,
  attachLogout,
  getDMSidebarHtml,
} from "../utils/time.js";

export default class extends AbstractView {
  constructor() {
    super();
    this.setTitle("Feed");
    this.presenceInterval = null;
  }
  async getHtml() {
    return `
  <div id="feed-container">
  <nav class="spa-nav">


  
    <div class="logo">FeedSpace</div>
        <a href="#" id="dm-btn" class="nav-btn dm-btn">
      <img src="./image/dm.png" alt="dm-icon">  
    </a>

    <div id="dm-notification" class="dm-notification hidden">
</div>


    <a href="/create" id="create-btn" data-link class="nav-btn create-btn">
      <img src="./image/create.png" alt="create-icon">
      <span>Create</span>
    </a>

   
    
    <a href="/login" id="logout-btn" data-link class="nav-btn logout-btn">
      <img src="./image/logout.png" alt="logout-icon">
      <span>Logout</span>
    </a>

 

  </nav>
</div>

<div id="dm-sidebar">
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


   <div class="parent">
  <div id="posts-grid" class="posts-grid"></div>

  <div class="dm">
  <div class="user-avatar">
      <div class="avatar-sm gradient-blue" id="user-avatar"></div>
      <span id="user-name" class="user-name"></span>
  </div>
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
</div>


   <div id="post-overlay" class="hidden">
  <div class="overlay-backdrop"></div>

  <div class="focused-post container">
    <button id="close-overlay" class="close-btn">✕</button>

    <!-- Left section: Post -->
    <div id="focused-post-content" class="post-section">
      <!-- Post content goes here -->
    </div>

    <!-- Right section: Comments -->
    <div class="comments-section">
      <div class="comments-header">
        <h3>Comments</h3>
        <span id="comments-count" class="count">0</span>
      </div>

      <div id="comments-list" class="comments-list">
        <!-- Individual comments will be appended here -->
      </div>

      <form id="comment-form" class="comment-input-container">
        <input type="text" id="comment-input" class="comment-input" placeholder="Add a comment..." required />
        <button type="submit" class="send-btn">
          <img src=./image/send.png>
        </button>
      </form>
    </div>
  </div>
</div>

  `;
  }

  // afterRender() {
  //   const bodyStyle = document.body.style;

  //   bodyStyle.display = "flex";
  //   bodyStyle.backgroundColor = "#132e2f";
  //   bodyStyle.flexDirection = "column";
  //   bodyStyle.fontFamily = '"Poppins", sans-serif';

  //   // overflow settings
  //   bodyStyle.overflowY = "auto";
  //   bodyStyle.overflowX = "hidden";

  //   // height
  //   bodyStyle.minHeight = "100vh";

  //   this.attachLogout();
  //   this.loadPosts();
  // }

  afterRender() {
    document.body.removeAttribute("style");

    Object.assign(document.body.style, {
      display: "flex",
      backgroundColor: "#132e2f",
      flexDirection: "column",
      fontFamily: '"Poppins", sans-serif',
      overflowY: "auto",
      overflowX: "hidden",
      minHeight: "100vh",
    });

    attachLogout();
    this.loadPosts();
    this.loadUserPresence();
    if (this.presenceInterval) clearInterval(this.presenceInterval); // just in case
    this.presenceInterval = setInterval(() => this.loadUserPresence(), 3000);

    document.addEventListener("click", (e) => {
      const userEl = e.target.closest(".dm-user");
      if (!userEl) return;

      const userId = userEl.dataset.userId;
      navigateTo(`/dm/${userId}`);
    });

    const dmBtn = document.getElementById("dm-btn");
    const dmSidebar = document.getElementById("dm-sidebar");

    dmBtn.addEventListener("click", (e) => {
      e.preventDefault();
      dmSidebar.classList.toggle("active");
    });

    function handleResize() {
      if (window.innerWidth > 900) {
        dmSidebar.classList.remove("active"); // ensures it is closed
      }
    }

    window.addEventListener("resize", handleResize);

    // Run once on page load in case window starts large
    handleResize();

    const socket = new WebSocket(
      `ws://localhost:3000/ws?session=${localStorage.getItem("sessionID")}`,
    );

    socket.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      switch (msg.type) {
        case "presence":
          return;

        case "message":
        default:
          if (!msg.content || !msg.from) return;
          if (msg.from === Number(localStorage.getItem("userID"))) return;

          showDMNotification(`Message from ${msg.username}`, msg.from);
      }
    };

    // Call it after rendering
    this.displayLoggedInUser();
  }

  async displayLoggedInUser() {
    const sessionID = localStorage.getItem("sessionID");
    const userID = Number(localStorage.getItem("userID"));

    if (!sessionID || !userID) return;

    try {
      const res = await fetch("/api/users", {
        headers: { Authorization: sessionID },
      });
      if (!res.ok) return;

      const users = await res.json();
      const currentUser = users.find((u) => u.id === userID);
      if (!currentUser) return;

      const avatarEl = document.getElementById("user-avatar");
      const nameEl = document.getElementById("user-name");

      avatarEl.textContent = getInitials(currentUser.nickname);
      nameEl.textContent = currentUser.nickname;
    } catch (err) {
      console.error("Failed to load logged-in user info", err);
    }
  }

  async loadPosts() {
    const sessionID = localStorage.getItem("sessionID");
    if (!sessionID) {
      navigateTo("/login");
      return;
    }

    const res = await fetch("/api/posts", {
      headers: { Authorization: sessionID },
    });

    if (!res.ok) {
      console.error("Failed to load posts");
      return;
    }

    const posts = await res.json();
    const grid = document.getElementById("posts-grid");

    // grid.innerHTML = ""; // clear previous posts

    posts.forEach((post) => {
      const postDiv = document.createElement("div");
      postDiv.classList.add("post-slot");
      postDiv.innerHTML = this.renderPost(post);
      grid.appendChild(postDiv);
    });

    grid.addEventListener("click", (e) => {
      const icon = e.target.closest(".comments-icon");
      if (!icon) return;

      const postCard = icon.closest(".post-card");
      const postId = postCard.dataset.id;

      this.openPostOverlay(postCard, postId);
    });
  }
  renderPost(post) {
    const categories = post.categories
      ? post.categories.split(",").map((c) => c.trim())
      : [];

    const initials = getInitials(post.author);

    return `
    <article class="post-card" data-id="${post.id}">
      <div class="post-header">
        <div class="avatar-sm gradient-blue">${initials}</div>
        <div class="post-user-info">
          <span class="post-author">${post.author}</span>
          <small>${formatTime(post.created_at)}</small>
        </div>
        
      </div>
      <hr class="post-separator">


      <h3>${post.title}</h3>
      <p>${post.body}</p>

      <div class="post-footer">
<div class="post-cat">
${categories.map((cat) => `<span class="tag">${cat}</span>`).join("")}
</div>


<img class="comments-icon" src="./image/comments.png" alt="comments">
</div>
     

    </article>
  `;
  }

  openPostOverlay(postCard, postId) {
    const overlay = document.getElementById("post-overlay");
    const focusedContent = document.getElementById("focused-post-content");

    // Blur background
    document.querySelector(".parent").classList.add("feed-blurred");

    focusedContent.innerHTML = "";
    const clonedPost = postCard.cloneNode(true);

    const commentsIcon = clonedPost.querySelector(".comments-icon");
    if (commentsIcon) commentsIcon.remove();

    focusedContent.appendChild(clonedPost);

    overlay.classList.remove("hidden");

    this.loadComments(postId);

    this.currentPostId = postId;
    this.attachCommentForm();

    document.getElementById("close-overlay").onclick = () =>
      this.closeOverlay();
  }

  closeOverlay() {
    document.getElementById("post-overlay").classList.add("hidden");
    document.querySelector(".parent").classList.remove("feed-blurred");
  }

  async loadComments(postId) {
    const res = await fetch(`/api/comments/${postId}`);
    const comments = await res.json();

    const list = document.getElementById("comments-list");
    const count = document.getElementById("comments-count");

    list.innerHTML = "";
    count.textContent = `[ ${comments.length} ]`;

    comments.forEach((c) => {
      const div = document.createElement("div");
      div.classList.add("comment-card");

      const initials = c.nickname
        .split(" ")
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

      div.innerHTML = `
      <div class="comment-header">
        <div class="avatar-sm gradient-blue">${initials}</div>

        <div class="comment-meta">
          <span class="comment-user">${c.nickname}</span>
          <span class="comment-time">${formatTime(c.created_at)}</span>
        </div>
      </div>

      <p class="comment-text">${c.comment}</p>
    `;

      list.appendChild(div);
    });
  }

  attachCommentForm() {
    const form = document.getElementById("comment-form");
    const input = document.getElementById("comment-input");

    if (!form) return;

    form.onsubmit = async (e) => {
      e.preventDefault();

      const comment = input.value.trim();
      if (!comment) return;

      const sessionID = localStorage.getItem("sessionID");

      const res = await fetch("/api/comments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: sessionID,
        },
        body: JSON.stringify({
          post_id: Number(this.currentPostId),
          comment: comment,
        }),
      });

      if (!res.ok) {
        console.error("Failed to create comment");
        return;
      }

      input.value = "";
      this.loadComments(this.currentPostId);
    };
  }

  async loadUserPresence() {
    const sessionID = localStorage.getItem("sessionID");
    if (!sessionID) return;

    const res = await fetch("/api/users", {
      headers: { Authorization: sessionID },
    });

    if (!res.ok) {
      console.error("Failed to load user presence");
      return;
    }

    const users = await res.json();
    const userID = Number(localStorage.getItem("userID"));

    // -------------------
    // Mobile / Sidebar lists (with avatars)
    // -------------------
    const onlineSide = document.getElementById("online-side");
    const offlineSide = document.getElementById("offline-side");
    onlineSide.innerHTML = "";
    offlineSide.innerHTML = "";

    // -------------------
    // Right-hand DM lists (just names + presence dot)
    // -------------------
    const onlineUsers = document.getElementById("online-users");
    const offlineUsers = document.getElementById("offline-users");
    onlineUsers.innerHTML = "";
    offlineUsers.innerHTML = "";

    users.forEach((user) => {
      if (user.id === userID) return; // skip yourself

      // --- Sidebar avatars ---
      const liSide = document.createElement("li");
      liSide.dataset.userId = user.id;
      liSide.className = "dm-user";
      const initials = getInitials(user.nickname);

      liSide.innerHTML = `
      <div class="avatar">${initials}</div>
      <span class="name">${user.nickname}</span>
    `;

      if (user.is_online) onlineSide.appendChild(liSide);
      else offlineSide.appendChild(liSide);

      // --- Right-hand DM users (no avatars) ---
      const liUsers = document.createElement("li");
      liUsers.dataset.userId = user.id;
      liUsers.className = "dm-user";

      liUsers.innerHTML = `
      <span class="presence ${user.is_online ? "online" : "offline"}">●</span>
      <span class="name">${user.nickname}</span>
    `;

      if (user.is_online) onlineUsers.appendChild(liUsers);
      else offlineUsers.appendChild(liUsers);
    });
  }

  cleanup() {
    if (this.presenceInterval) {
      clearInterval(this.presenceInterval);
      this.presenceInterval = null;
    }
  }

  // showDMNotification(text, userId) {
  //   const notif = document.getElementById("dm-notification");
  //   if (!notif) return;

  //   notif.textContent = text;
  //   notif.classList.remove("hidden");

  //   notif.onclick = () => {
  //     navigateTo(`/dm/${userId}`);
  //     notif.classList.add("hidden");
  //   };

  //   console.log(userId);

  //   clearTimeout(notif._timeout);
  //   notif._timeout = setTimeout(() => {
  //     notif.classList.add("hidden");
  //   }, 4000);
  // }
}
