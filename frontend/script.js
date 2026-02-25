const registerButton = document.getElementById("register");
const loginButton = document.getElementById("login");
const container = document.getElementById("container");

registerButton.addEventListener("click", () => {
  container.classList.add("right-panel-active");
});

loginButton.addEventListener("click", () => {
  container.classList.remove("right-panel-active");
});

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
   
    loginForm.reset();


  } else {
    errorLogin.style.display = "block";
    errorLogin.textContent = json.message;
    // alert("Error: " + json.message);
  }
});

// const registerButton = document.getElementById("register");
// const loginButton = document.getElementById("login");
// const container = document.getElementById("container");

// registerButton.addEventListener("click", () => {
//   container.classList.add("right-panel-active");
// });

// loginButton.addEventListener("click", () => {
//   container.classList.remove("right-panel-active");
// });

// const registerForm = document.querySelector(".register-container form");
// const loginForm = document.querySelector(".login-container form");
// const errorRegister = document.querySelector(".error-msg");
// const errorLogin = document.querySelector(".error-msg-login");

// // Register form
// registerForm.addEventListener("submit", async (e) => {
//   e.preventDefault();

//   const data = {
//     nickname: registerForm.nickname.value,
//     age: parseInt(registerForm.age.value),
//     gender: registerForm.gender.value,
//     fname: registerForm.fname.value,
//     lname: registerForm.lname.value,
//     email: registerForm.email.value,
//     pass: registerForm.pass.value,
//   };

//   const res = await fetch("/api/register", {
//     method: "POST",
//     headers: { "Content-Type": "application/json" },
//     body: JSON.stringify(data),
//   });

//   const json = await res.json();
//   if (json.success) {
//     errorRegister.style.display = "block";
//     errorRegister.textContent = `Welcome aboard!\nPlease log in to continue.`;
//     // alert("Registration successful!");
//     registerForm.reset();
//   } else {
//     errorRegister.style.display = "block";
//     errorRegister.textContent = json.message;
//     // error.style.color = "maroon"
//     // alert("Error: " + json.message);
//   }
// });

// // Login form
// loginForm.addEventListener("submit", async (e) => {
//   e.preventDefault();

//   const data = {
//     ename: loginForm.ename.value.trim(),
//     pass: loginForm.pass.value,
//   };

//   console.log("Login request:", data);

//   const res = await fetch("/api/login", {
//     method: "POST",
//     headers: { "Content-Type": "application/json" },
//     body: JSON.stringify(data),
//   });

//   const json = await res.json();
//   console.log("Login response:", json);

//   if (json.success) {
//     // alert("Login successful!");

//     // Store user info in localStorage
//     localStorage.setItem(
//       "userSession",
//       JSON.stringify({
//         username: data.ename,
//         loginTime: new Date().toISOString(),
//       }),
//     );

//     // Update SPA view

//     loginForm.reset();

//     // Hide both forms (register + login)
//     document.querySelector(".register-container").style.display = "none";
//     document.querySelector(".container").style.display = "none";
//     document.querySelector(".login-container").style.display = "none";
//     document.querySelector(".overlay-container").style.display = "none";

//     // Show your SPA dashboard / new content
//     document.getElementById("feed").style.display = "block";
//     // const dashboard = document.createElement("div");
//     // dashboard.innerHTML = `
//     //   <h1>Welcome, ${data.ename}!</h1>
//     //   <p>You are now logged in. Start exploring the forum.</p>
//     // `;
//     // dashboard.style.padding = "40px";
//     // document.getElementById("container").appendChild(dashboard);
//   } else {
//     errorLogin.style.display = "block";
//     errorLogin.textContent = json.message;
//     // alert("Error: " + json.message);
//   }
// });

// window.addEventListener("load", () => {
//   const session = JSON.parse(localStorage.getItem("userSession"));
//   if (session) {
//     // User is logged in, show dashboard
//     document.querySelector(".register-container").style.display = "none";
//     document.querySelector(".login-container").style.display = "none";
//     document.getElementById("feed").style.display = "block";
//   } else {
//     // Show login/register
//     document.querySelector(".register-container").style.display = "block";
//     document.querySelector(".login-container").style.display = "block";
//     document.getElementById("feed").style.display = "none";
//   }
// });

// document.getElementById("logout").addEventListener("click", () => {
//   localStorage.removeItem("userSession");
//   window.location.reload();
// });
