import AbstractView from "./AbstractView.js";
import {
  formatTime,
  getDMSidebarHtml,
  getInitials,
  showDMNotification,
  attachLogout,
} from "../utils/time.js";
import { navigateTo } from "../index.js";

export default class extends AbstractView {
  constructor(params) {
    super();
    this.setTitle("Direct Message");
    const parsedId = Number(params?.userId);
    this.otherUserId =
      Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
    this.myUserId = Number(localStorage.getItem("userID"));
    this.typingUserId = null;
    this.offset = 0;
    this.limit = 10;
    this.loading = false;
    this.currentChatUserStatus = null;
    this.hasMoreMessages = true; // Track if there are more messages to load
    this.presenceInterval = null;
  }

  async getHtml() {
    return `
    <div id="dm-container" class="dm-layout">
      <!-- Sidebar (KEEP getDMSidebarHtml) -->
      <aside id="dm-sidebar-container" class="dm-sidebar">
        <div class="dm-sidebar-header">
          <span class="back-arrow" id="back-arrow">⇠</span>
          <h2 >From Chat to Feed </h2>
          <div id="dm-notification" class="dm-notification hidden"></div>

          
        </div>

        ${getDMSidebarHtml()}
      </aside>

      <!-- Chat -->
      <main id="dm-chat" class="dm-chat">
        <header id="chat-header" class="dm-chat-header">
          <div class="chat-user-info">
           

            <div class="avatar" id="dm-chat-avatar"></div>
            <div>
              <div class="username" id="dm-chat-username"></div>
              <div class="chat-status" id="dm-chat-status"></div>
            </div>

           <div class="header-actions">
            <a id="mobile-dm-btn" class="mobile-dm-btn">
              <img src="/image/dm.png" alt="dm">
            </a>

                     <a href="/create" id="create-btn" data-link class="nav-btn create-btn">
      <img src="/image/create.png" alt="create-icon">
      <span>Create</span>
    </a>
    
            <a href="/feed" id="feed-btn" class="feed-btn">
              <img src="/image/feed.png" alt="feed-icon">
              <span>Feed</span>
            </a>

            <a href="/login" id="logout-btn" class="logout-btn">
              <img src="/image/logout.png" alt="logout-icon">
              <span>Logout</span>
            </a>

   

            </div>

          </div>
        </header>

        <div id="messages-box" class="dm-messages-box">
          <div id="loading-indicator" class="loading-indicator" style="display: none; text-align: center; padding: 10px; color: #8b9a9f;">
            Loading older messages...
          </div>
          <div id="messages" class="dm-messages"></div>
        </div>

        <div id="typing-indicator" class="typing-indicator hidden">
          <span id="typing-name"></span>
          <div class="typing-dots">
            <span></span><span></span><span></span>
          </div>
        </div>

        <form id="dm-form" class="dm-input-area">
          <input
            type="text"
            id="dm-input"
            placeholder="Type a message..."
            required
          />
          <button type="submit" class="send-btn">➤</button>
        </form>
      </main>

    </div>
  `;
  }

  afterRender() {
    const messagesBox = document.getElementById("messages-box");
    const messages = document.getElementById("messages");
    const form = document.getElementById("dm-form");
    const input = document.getElementById("dm-input");
    const sidebar = document.getElementById("dm-sidebar-container");

    sidebar.addEventListener("click", (e) => {
      const userEl = e.target.closest(".dm-user");
      if (!userEl) return;

      const userId = userEl.dataset.userId;
      if (!userId) return;

      const nickname = userEl.querySelector(".name").textContent;

      // Reset messages and offset when switching users
      this.otherUserId = Number(userId);
      const messagesContainer = document.getElementById("messages");
      messagesContainer.innerHTML = "";
      this.offset = 0;
      this.hasMoreMessages = true;

      // Load messages and scroll to bottom
      this.loadMessages().then(() => {
        const messagesBox = document.getElementById("messages-box");
        messagesBox.scrollTop = messagesBox.scrollHeight;
      });

      navigateTo(`/dm/${userId}`);
    });

    // -------------------------------
    // Load user presence every 3s
    // -------------------------------
    const loadUserPresence = () => {
      const sessionID = localStorage.getItem("sessionID");
      if (!sessionID) return;
      const userID = Number(localStorage.getItem("userID"));
      fetch("/api/users", { headers: { Authorization: sessionID } })
        .then((res) => res.json())
        .then((users) => {
          const onlineList = sidebar.querySelector("#online-users");
          const offlineList = sidebar.querySelector("#offline-users");
          onlineList.innerHTML = "";
          offlineList.innerHTML = "";

          users.forEach((user) => {
            if (user.id === userID) return;

            const li = document.createElement("li");
            li.dataset.userId = user.id;
            li.className = "dm-user";
            const initials = getInitials(user.nickname);

            li.innerHTML = `
              <div class="avatar">${initials}</div>
              <span class="name">${user.nickname}</span>
            `;

            if (user.is_online) onlineList.appendChild(li);
            else offlineList.appendChild(li);
          });
          this.updateChatStatus(users);
 let userIdFromUrl = this.otherUserId;
 this.typingUserId = null;
document.getElementById("typing-indicator")?.classList.add("hidden");

          const exists = users.some(
            (u) => Number(u.id) === Number(this.otherUserId),
          );

          let fallbackHappened = false;

          if (!exists) {
            userIdFromUrl = users[0]?.id || null;

            this.otherUserId = Number(userIdFromUrl);
            fallbackHappened = true;
          }

          if (userIdFromUrl) {
            this.updateHeaderByUserId(userIdFromUrl);
          }

          if (fallbackHappened) {
            const messagesContainer = document.getElementById("messages");
            const messagesBox = document.getElementById("messages-box");

            messagesContainer.innerHTML = "";
            this.offset = 0;
            this.hasMoreMessages = true;

            this.loadMessages().then(() => {
              messagesBox.scrollTop = messagesBox.scrollHeight;
            });

            // optional: update URL
            navigateTo(`/dm/${userIdFromUrl}`);
          }
        });
    };
    loadUserPresence();
    if (this.presenceInterval) clearInterval(this.presenceInterval); // just in case
    this.presenceInterval = setInterval(() => loadUserPresence(), 3000);

    // -------------------------------
    // WebSocket for live messages
    // -------------------------------
    const socket = new WebSocket(
      `ws://localhost:3000/ws?session=${localStorage.getItem("sessionID")}`,
    );

    let typingTimeout = null;
    let isTyping = false;
    const TYPING_DELAY = 500;

    const sendTypingStart = () => {
      if (!this.otherUserId) return;

      if (!isTyping) {
        isTyping = true;
        socket.send(
          JSON.stringify({
            type: "typing_start",
            to: Number(this.otherUserId),
          }),
        );
      }

      clearTimeout(typingTimeout);

      typingTimeout = setTimeout(() => {
        sendTypingStop();
      }, TYPING_DELAY);
    };

    const sendTypingStop = () => {
      if (!isTyping) return;

      isTyping = false;

      socket.send(
        JSON.stringify({
          type: "typing_stop",
          to: Number(this.otherUserId),
        }),
      );
    };

    input.addEventListener("input", sendTypingStart);

    input.addEventListener("blur", () => {
      sendTypingStop();
    });

    form.addEventListener("submit", () => {
      sendTypingStop();
    });

    socket.onmessage = (e) => {
      const data = JSON.parse(e.data);

      if (data.type === "typing_start") {
        if (Number(data.userId) !== Number(this.otherUserId)) return;

          this.typingUserId = Number(data.userId);

        const indicator = document.getElementById("typing-indicator");
        const nameEl = document.getElementById("typing-name");

        nameEl.textContent = `${data.username} is typing`;
        indicator.classList.remove("hidden");

        return;
      }

      if (data.type === "typing_stop") {
        if (Number(data.userId) !== Number(this.otherUserId)) return;
this.typingUserId = null;
        const indicator = document.getElementById("typing-indicator");
        indicator.classList.add("hidden");

        return;
      }

      // presence update
      if (data.type === "presence") {
        const sidebar = document.getElementById("dm-sidebar-container");
        const onlineList = sidebar.querySelector("#online-users");
        const offlineList = sidebar.querySelector("#offline-users");

        const userEl = sidebar.querySelector(`[data-user-id="${data.userId}"]`);

        if (userEl) {
          const alreadyOnline = userEl.parentElement === onlineList;

          if (data.is_online && !alreadyOnline) {
            onlineList.appendChild(userEl);
          }

          if (!data.is_online && alreadyOnline) {
            offlineList.appendChild(userEl);
          }
        }

        // update chat header status instantly
        if (Number(data.userId) === Number(this.otherUserId)) {
          const statusEl = document.getElementById("dm-chat-status");

          if (data.is_online) {
            statusEl.textContent = "Active now";
            statusEl.className = "chat-status online";
          } else {
            statusEl.textContent = "Offline";
            statusEl.className = "chat-status offline";
          }
        }

        return;
      }
      const msg = data;

      // Determine class based on sender
      const isMine = msg.sender_id === this.myUserId;

      if (msg.sender_id !== this.myUserId) {
        showDMNotification(`Message from ${msg.username}`, msg.sender_id);
      }

      const div = document.createElement("div");
      div.className = isMine ? "message message-mine" : "message message-other";

      const label = isMine ? "You" : msg.username;
      div.innerHTML = `
  <div class="message-label">${label}</div>
  <div class="message-content">${msg.content}</div>
  <div class="message-time">${formatTime(msg.created)}</div>
`;
      messages.append(div); // New messages go to bottom

      // Auto-scroll if near bottom
      if (
        messagesBox.scrollHeight -
          messagesBox.scrollTop -
          messagesBox.clientHeight <
        100
      ) {
        messagesBox.scrollTop = messagesBox.scrollHeight;
      }
    };

    socket.onopen = () => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;

        const now = new Date();
        const div = document.createElement("div");
        div.className = "message message-mine";
        div.innerHTML = `
    <div class="message-label">You</div>
    <div class="message-content">${text}</div>
    <div class="message-time">${formatTime(now)}</div>
  `;

        messages.append(div); // Your message goes to bottom
        messagesBox.scrollTop = messagesBox.scrollHeight;

        socket.send(
          JSON.stringify({
            type: "message",
            to: Number(this.otherUserId),
            content: text,
          }),
        );

        input.value = "";
      });
    };

    // -------------------------------
    // Infinite scroll for older messages
    // -------------------------------
    const loadingIndicator = document.getElementById("loading-indicator");

    const throttle = (fn, delay) => {
      let last = 0;

      return (...args) => {
        const now = Date.now();
        if (now - last >= delay) {
          last = now;
          fn(...args);
        }
      };
    };

    const throttledScroll = throttle(async () => {
      if (
        messagesBox.scrollTop <= 10 &&
        !this.loading &&
        this.hasMoreMessages
      ) {
        this.loading = true;
        loadingIndicator.style.display = "block";

        const oldScrollHeight = messagesBox.scrollHeight;
        const oldScrollTop = messagesBox.scrollTop;

        this.offset += this.limit;

        try {
          const loadedCount = await this.loadMessages(true);

          if (loadedCount === 0) {
            this.hasMoreMessages = false;
            loadingIndicator.textContent = "No more messages";
            setTimeout(() => {
              loadingIndicator.style.display = "none";
            }, 2000);
          } else {
            const newScrollHeight = messagesBox.scrollHeight;
            messagesBox.scrollTop =
              oldScrollTop + (newScrollHeight - oldScrollHeight);
            loadingIndicator.style.display = "none";
          }
        } catch (error) {
          console.error(error);
          loadingIndicator.style.display = "none";
        }

        this.loading = false;
      }
    }, 50);

    messagesBox.addEventListener("scroll", throttledScroll);

    // Load initial messages and scroll to bottom
    this.loadMessages().then(() => {
      messagesBox.scrollTop = messagesBox.scrollHeight;
    });

    attachLogout();

    const mobileBtn = document.getElementById("mobile-dm-btn");

    mobileBtn?.addEventListener("click", () => {
      sidebar.classList.toggle("active");
    });

    // Auto close when resizing to desktop
    function handleResize() {
      if (window.innerWidth > 900) {
        sidebar.classList.remove("active");
      }
    }

    window.addEventListener("resize", handleResize);
    handleResize();

    const backArrow = document.getElementById("back-arrow");
    backArrow?.addEventListener("click", () => navigateTo("/feed"));
  }

  // -------------------------------
  // Fetch messages from server
  // -------------------------------
  async loadMessages(prepend = false) {
    // Don't set loading here, it's managed by the scroll handler

     if (!this.otherUserId) {
      return 0; // no selected user yet
    }
    const wasLoading = this.loading;
    if (!prepend && !wasLoading) {
      this.loading = true;
    }

    try {
      const res = await fetch(
        `/api/messages?userId=${this.otherUserId}&limit=${this.limit}&offset=${this.offset}`,
        { headers: { Authorization: localStorage.getItem("sessionID") } },
      );

      if (!res.ok) {
        if (!prepend && !wasLoading) this.loading = false;
        return 0;
      }

      const data = await res.json();
      const messages = document.getElementById("messages");

      // Process messages in order (they come oldest to newest from backend)
      data.forEach((msg) => {
        const isMine = msg.sender_id === this.myUserId;
        const div = document.createElement("div");
        div.className = isMine
          ? "message message-mine"
          : "message message-other";

        const label = isMine ? "You" : msg.username;
        div.innerHTML = `
        <div class="message-label">${label}</div>
        <div class="message-content">${msg.content}</div>
        <div class="message-time">${formatTime(msg.created)}</div>
      `;

        if (prepend) {
          // When loading older messages (scrolling up), prepend to top
          messages.prepend(div);
        } else {
          // Initial load, append to bottom (oldest to newest)
          messages.append(div);
        }
      });

      if (!prepend && !wasLoading) this.loading = false;
      return data.length;
    } catch (error) {
      console.error("Error in loadMessages:", error);
      if (!prepend && !wasLoading) this.loading = false;
      return 0;
    }
  }

  updateHeaderByUserId(userId) {
    const sidebar = document.getElementById("dm-sidebar-container");
    const userEl = sidebar.querySelector(`.dm-user[data-user-id="${userId}"]`);
    if (!userEl) return;

    const nickname = userEl.querySelector(".name").textContent;
    const initials = getInitials(nickname);

    this.currentUserId = Number(userId);
    this.currentUserNickname = nickname;
    this.currentUserInitials = initials;

    const chatAvatar = document.getElementById("dm-chat-avatar");
    const chatUsername = document.getElementById("dm-chat-username");

    chatAvatar.textContent = initials;
    chatUsername.textContent = nickname;
  }

  updateChatStatus(users) {
    if (!this.otherUserId) return;

    const statusEl = document.getElementById("dm-chat-status");
    if (!statusEl) return;

    const user = users.find((u) => Number(u.id) === Number(this.otherUserId));
    if (!user) return;

    if (this.currentChatUserStatus === user.is_online) return;

    this.currentChatUserStatus = user.is_online;

    if (user.is_online) {
      statusEl.textContent = "Active now";
      statusEl.className = "chat-status online";
    } else {
      statusEl.textContent = "Offline";
      statusEl.className = "chat-status offline";
    }
  }

  cleanup() {
    if (this.presenceInterval) {
      clearInterval(this.presenceInterval);
      this.presenceInterval = null;
    }
  }
}
