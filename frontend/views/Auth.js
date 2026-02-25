import AbstractView from "./AbstractView.js";
import { navigateTo } from "../index.js";

export default class extends AbstractView {
  constructor(params) {
    super();
    this.mode = params.mode || "login";
    document.title = this.mode === "login" ? "Login" : "Register";
  }

  async getHtml() {
    return `
    
      <div class="container ${this.mode === "register" ? "right-panel-active" : ""}" id="container">

       
         <div class="form-container register-container">
        <form action="./api/register" method="POST" id="register-form">
          <h1>Register</h1>
          <div class="error-msg"><p></p></div>
          <input type="text" name="nickname" placeholder="Nickname" />
          <input type="number" name="age" placeholder="Age" />
          <div class="content">
            <div class="radio-group">
              <label for="female">Gender:</label>
              <input
                type="radio"
                id="female"
                name="gender"
                value="female"
                class="radio-btn"
              />
              <label for="female">Female</label>

              <input
                type="radio"
                id="male"
                name="gender"
                value="male"
                class="radio-btn"
              />
              <label for="male">Male</label>
            </div>
          </div>
          <input type="text" name="fname" placeholder="First Name" />
          <input type="text" name="lname" placeholder="Last Name" />
          <input type="email" name="email" placeholder="Email" />
          <input type="password" name="pass" placeholder="Password" />
          <button>Register</button>
        </form>
      </div>

      <div class="form-container login-container">
        <form action="./api/login" method="POST" id="login-form">
          <h1>Login</h1>
          <div class="error-msg-login"><p></p></div>
          <input type="text" name="ename" placeholder="Email or Nickname" />
          <input type="password" name="pass" placeholder="Password" />
        
          <button>Login</button>
        </form>
      </div>

      <div class="overlay-container">
        <div class="overlay">
          <video class="overlay-video" autoplay muted loop playsinline>
            <source src="./image/college.mp4" type="video/mp4" />
          </video>

          <div class="overlay-panel overlay-left">
            <h1 class="title">
              Welcome<br />
              Back
            </h1>
            <p>
              Already a member?<br />
              Login to continue your discussions and messages.
            </p>
            <button class="ghost" id="to-login">
              Login
              <i class="lni lni-arrow-left login"></i>
            </button>
          </div>
          <div class="overlay-panel overlay-right">
            <h1 class="title">
              Join the<br />
              Campus Community
            </h1>
            <p>
              Create an account to connect, discuss, and share knowledge with
              the community.
            </p>
            <button class="ghost" id="to-register">
              Register
              <i class="lni lni-arrow-right register"></i>
            </button>
          </div>
        </div>
      </div>
    </div>
      
    `;
  }

  afterRender() {
    document.body.style.display = "flex";
    document.body.style.backgroundColor = "#132e2f";
    document.body.style.justifyContent = "center";
    document.body.style.alignItems = "center";
    document.body.style.flexDirection = "column";
    document.body.style.fontFamily = '"Poppins", sans-serif';
    document.body.style.overflow = "hidden";
    document.body.style.height = "100vh";

    // SPA navigation buttons
    document
      .getElementById("to-register")
      ?.addEventListener("click", () => navigateTo("/register"));
    document
      .getElementById("to-login")
      ?.addEventListener("click", () => navigateTo("/login"));

    const registerForm = document.querySelector(".register-container form");
    const loginForm = document.querySelector(".login-container form");
    const errorRegister = document.querySelector(".error-msg");
    const errorLogin = document.querySelector(".error-msg-login");

    // Register form
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const data = {
        nickname: registerForm.nickname.value,
        age: parseInt(registerForm.age.value),
        gender: registerForm.gender.value,
        fname: registerForm.fname.value,
        lname: registerForm.lname.value,
        email: registerForm.email.value,
        pass: registerForm.pass.value,
      };

      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const json = await res.json();
      if (json.success) {
        errorRegister.style.display = "block";
        errorRegister.textContent = `Welcome aboard!\nPlease log in to continue.`;
        // alert("Registration successful!");
        registerForm.reset();
      } else {
        errorRegister.style.display = "block";
        errorRegister.textContent = json.message;
        // error.style.color = "maroon"
        // alert("Error: " + json.message);
      }
    });

    // Login form
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const data = {
        ename: loginForm.ename.value.trim(),
        pass: loginForm.pass.value,
      };

      console.log("Login request:", data);

      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const json = await res.json();
      console.log("Login response:", json);

      if (json.success) {
        localStorage.setItem("sessionID", json.sessionID);
        localStorage.setItem("userID", json.userID);
        navigateTo("/feed");
        loginForm.reset();
      } else {
        errorLogin.style.display = "block";
        errorLogin.textContent = json.message;
        // alert("Error: " + json.message);
      }
    });
  }
}
