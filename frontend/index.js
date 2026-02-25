import Auth from "./views/Auth.js";
import Feed from "./views/feed.js";
import Create from "./views/create.js";
import DM from "./views/dm.js";

const navigateTo = (url) => {
  history.pushState(null, null, url);
  router();
};

const checkSession = async () => {
  const sessionID = localStorage.getItem("sessionID");
  if (!sessionID) return false; // no session, user not logged in

  const res = await fetch("/api/session", {
    headers: {
      Authorization: sessionID,
    },
  });

  return res.status === 200;
};

const pathToRegex = (path) =>
  new RegExp(
    "^" + path.replace(/\//g, "\\/").replace(/:\w+/g, "([^/]+)") + "$",
  );

const getParams = (match) => {
  const values = match.result.slice(1);
  const keys = Array.from(match.route.path.matchAll(/:(\w+)/g)).map(
    (result) => result[1],
  );

  return Object.fromEntries(keys.map((key, i) => [key, values[i]]));
};

let view = null;

const router = async () => {
  const routes = [
    { path: "/login", view: Auth, public: true, mode: "login" },
    { path: "/register", view: Auth, public: true, mode: "register" },
    { path: "/feed", view: Feed, public: false },
    { path: "/create", view: Create, public: false },
    { path: "/dm/:userId", view: DM, public: false },
  ];

  const potentialMatches = routes.map((route) => {
    return {
      route,
      result: location.pathname.match(pathToRegex(route.path)),
    };
  });

  let match = potentialMatches.find((m) => m.result !== null);

  if (!match) {
    match = {
      route: routes[0],
      result: [location.pathname],
    };
  }

  if (!match.route.public && !(await checkSession())) {
    navigateTo("/login");
    return;
  }

  const params = {
    ...getParams(match),
    mode: match.route.mode,
  };

    if (view?.cleanup) {
    view.cleanup();
  }

  view = new match.route.view(params);

  document.querySelector("#app").innerHTML = await view.getHtml();
  view.afterRender?.();
};

window.addEventListener("popstate", router);

document.addEventListener("DOMContentLoaded", () => {
  document.body.addEventListener("click", (e) => {
    if (e.target.matches("[data-link]")) {
      e.preventDefault();
      navigateTo(e.target.href);
    }
  });

  router();
});
export { navigateTo };
