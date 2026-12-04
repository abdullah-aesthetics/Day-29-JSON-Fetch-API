// ---------- Settings ----------
const BASE_URL = "https://jsonplaceholder.typicode.com";
const REQUEST_TIMEOUT_MS = 8000; // give up after 8 seconds

// Different requests you can pick in the page to test the error handling.
// "normal" is the real, working request. The others show the other states on purpose.
const SCENARIOS = {
  normal:    { url: BASE_URL + "/users",                     timeout: REQUEST_TIMEOUT_MS },
  slow:      { url: BASE_URL + "/users",                     timeout: REQUEST_TIMEOUT_MS, delay: 2000 }, // waits 2 s first, to see the loading state
  emptyList: { url: BASE_URL + "/users?id=0",                timeout: REQUEST_TIMEOUT_MS }, // no user has id 0 -> []
  notFound:  { url: BASE_URL + "/userz",                      timeout: REQUEST_TIMEOUT_MS }, // wrong path -> 404
  network:   { url: "https://jsonplaceholder.invalid/users",  timeout: REQUEST_TIMEOUT_MS }, // server does not exist
  timeout:   { url: BASE_URL + "/users",                      timeout: 1 }                    // 1 ms is too short
};

// ---------- Page elements ----------
const resultsEl = document.getElementById("results");
const loadingEl = document.getElementById("loading");
const errorEl = document.getElementById("error");
const errorTitleEl = document.getElementById("error-title");
const errorTextEl = document.getElementById("error-text");
const countEl = document.getElementById("count");
const reloadBtn = document.getElementById("reload-btn");
const retryBtn = document.getElementById("retry-btn");
const scenarioSelect = document.getElementById("scenario-select");
const searchInput = document.getElementById("search-input");
const emptyEl = document.getElementById("empty");
const emptyRetryBtn = document.getElementById("empty-retry-btn");
const noResultsEl = document.getElementById("no-results");
const noResultsTitleEl = document.getElementById("no-results-title");
const clearBtn = document.getElementById("clear-btn");

// All users from the API. We fetch ONCE and keep them here,
// then search inside this array (no new API request for every letter typed).
let allUsers = [];

// The page is always in exactly ONE of these states:
//   "loading" -> waiting for the API (a new request cannot start now)
//   "error"   -> the request failed
//   "empty"   -> the request worked but the server sent no users
//   "ready"   -> we have users (and the search may show all of them or only some)
let state = "idle"; // "idle" = page just opened, nothing requested yet

// ---------- Errors ----------
// Our own error type. "type" tells us WHAT went wrong, so we can show the right message.
// type: "network" | "timeout" | "http" | "parse" | "data"
class ApiError extends Error {
  constructor(type, message, status) {
    super(message);
    this.name = "ApiError";
    this.type = type;
    this.status = status; // only used for "http" errors (404, 500, ...)
  }
}

// ---------- 1. The async request function ----------
// Returns a Promise that is fulfilled with the users array,
// or rejected with an ApiError that explains the failure.
async function fetchUsers(url, timeoutMs) {
  // AbortController lets us cancel a request that takes too long
  const controller = new AbortController();
  const timerId = setTimeout(function () { controller.abort(); }, timeoutMs);

  let response;
  try {
    response = await fetch(url, { signal: controller.signal });
  } catch (error) {
    // fetch() only rejects when no answer arrived at all
    if (error.name === "AbortError") {
      throw new ApiError("timeout", "No answer within " + timeoutMs + " ms");
    }
    throw new ApiError("network", "Could not reach the server (" + error.message + ")");
  } finally {
    clearTimeout(timerId); // the answer arrived (or failed), so stop the timer
  }

  // fetch() does NOT reject for 404 or 500, so we must check response.ok ourselves
  if (!response.ok) {
    throw new ApiError("http", "Server answered with status " + response.status, response.status);
  }

  // .json() can fail too, for example if the server sends HTML instead of JSON
  let data;
  try {
    data = await response.json();
  } catch (error) {
    throw new ApiError("parse", "The response was not valid JSON");
  }

  // Valid JSON is still not always the data we expect
  if (!Array.isArray(data)) {
    throw new ApiError("data", "Expected a list of users but got something else");
  }
  return data; // may be an empty list: that is the "empty" state, not an error
}

// ---------- 2. Turn an error into a message a normal user can understand ----------
function describeError(error) {
  if (error instanceof ApiError) {
    switch (error.type) {
      case "network":
        return {
          title: "Can't reach the server",
          text: "Check your internet connection and try again."
        };
      case "timeout":
        return {
          title: "The server is taking too long",
          text: "The request was stopped because it took too long. Try again in a moment."
        };
      case "http":
        if (error.status === 404) {
          return {
            title: "Data not found (error 404)",
            text: "The address of the API may be wrong, or the data was moved."
          };
        }
        if (error.status === 429) {
          return {
            title: "Too many requests (error 429)",
            text: "Wait a little before trying again."
          };
        }
        if (error.status >= 500) {
          return {
            title: "The server has a problem (error " + error.status + ")",
            text: "This is not your fault. Try again later."
          };
        }
        return {
          title: "The request was rejected (error " + error.status + ")",
          text: "The server did not accept the request."
        };
      case "parse":
      case "data":
        return {
          title: "Unexpected data",
          text: "The server answered, but the data was not in the format this page expects."
        };
    }
  }

  // Anything else is probably a bug in our own code (for example, a missing property)
  return {
    title: "Something went wrong",
    text: "An unexpected problem happened. Try again."
  };
}

// ---------- 3. Rendering (same as Day 29) ----------
function getInitials(name) {
  return name
    .split(" ")
    .filter(function (part) { return !part.endsWith("."); }) // skips titles like "Mrs."
    .slice(0, 2)
    .map(function (part) { return part[0].toUpperCase(); })
    .join("");
}

function addDetail(list, label, value) {
  const dt = document.createElement("dt");
  dt.textContent = label;
  const dd = document.createElement("dd");
  dd.textContent = value;
  list.append(dt, dd);
}

function createUserCard(user) {
  const card = document.createElement("article");
  card.className = "user";

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = getInitials(user.name);
  avatar.setAttribute("aria-hidden", "true");

  const body = document.createElement("div");

  const name = document.createElement("h2");
  name.textContent = user.name;

  const username = document.createElement("p");
  username.className = "username";
  username.textContent = "@" + user.username;

  const details = document.createElement("dl");
  details.className = "details";
  addDetail(details, "Email", user.email);
  addDetail(details, "City", user.address.city);
  addDetail(details, "Phone", user.phone);
  addDetail(details, "Website", user.website);
  addDetail(details, "Company", user.company.name);

  body.append(name, username, details);
  card.append(avatar, body);
  return card;
}

// Draw the given users on the page (only draws, does not decide which users)
function renderUsers(users) {
  resultsEl.innerHTML = "";
  users.forEach(function (user) {
    resultsEl.appendChild(createUserCard(user));
  });
}

// ---------- 3b. Search ----------
// One lowercase text with everything we let the user search in
function getSearchText(user) {
  return [user.name, user.username, user.email, user.address.city, user.company.name]
    .join(" ")
    .toLowerCase();
}

// Keep only the users that match ALL the words typed (ignores capital letters and extra spaces)
function filterUsers(users, query) {
  const words = query.toLowerCase().split(" ").filter(function (word) { return word !== ""; });

  if (words.length === 0) {
    return users; // empty search -> show everyone
  }

  return users.filter(function (user) {
    const text = getSearchText(user);
    return words.every(function (word) { return text.includes(word); });
  });
}

// ---------- 4. One place that decides what the page shows ----------
// Everything on the page comes from the "state" variable, so two states can never overlap.
function updateView() {
  const isLoading = state === "loading";
  const isError = state === "error";
  const isEmpty = state === "empty";
  const isReady = state === "ready";

  // Panels: only the one for the current state is visible
  loadingEl.hidden = !isLoading;
  errorEl.hidden = !isError;
  emptyEl.hidden = !isEmpty;

  // Actions that make no sense right now are disabled
  reloadBtn.disabled = isLoading;      // a request is already running
  scenarioSelect.disabled = isLoading;
  searchInput.disabled = !isReady;     // nothing to search yet
  searchInput.placeholder = isReady
    ? "Name, email, city or company"
    : "Available once users are loaded";
  resultsEl.setAttribute("aria-busy", String(isLoading));

  if (!isReady) {
    // No old results or old counts that could mislead the user
    resultsEl.innerHTML = "";
    countEl.hidden = true;
    noResultsEl.hidden = true;
    return;
  }

  // Ready: filter the users and show them, or the "no matches" message
  const query = searchInput.value.trim();
  const matches = filterUsers(allUsers, query);

  renderUsers(matches);

  countEl.textContent = query === ""
    ? "Showing " + allUsers.length + " users"
    : "Showing " + matches.length + " of " + allUsers.length + " users";
  countEl.hidden = false;

  if (matches.length === 0) {
    noResultsTitleEl.textContent = "No users match \u201c" + query + "\u201d";
    noResultsEl.hidden = false;
  } else {
    noResultsEl.hidden = true;
  }
}

function setState(newState) {
  state = newState;
  updateView();
}

function clearSearch() {
  searchInput.value = "";
  updateView();
  searchInput.focus();
}

function wait(milliseconds) {
  return new Promise(function (resolve) { setTimeout(resolve, milliseconds); });
}

// ---------- 5. Controller: loading -> ready / empty / error ----------
async function loadUsers() {
  if (state === "loading") {
    return; // a request is already running, do not start a second one
  }

  const scenario = SCENARIOS[scenarioSelect.value];

  allUsers = [];
  searchInput.value = ""; // new data -> new search
  setState("loading");

  try {
    if (scenario.delay) {
      await wait(scenario.delay); // only used to demonstrate the loading state
    }

    const users = await fetchUsers(scenario.url, scenario.timeout);
    allUsers = users;
    setState(users.length === 0 ? "empty" : "ready");
  } catch (error) {
    console.error("Loading users failed:", error); // technical details for the developer
    const message = describeError(error);           // friendly message for the user
    errorTitleEl.textContent = message.title;
    errorTextEl.textContent = message.text;
    setState("error");
  }
}

// ---------- 6. Events (no inline onclick) ----------
reloadBtn.addEventListener("click", loadUsers);
retryBtn.addEventListener("click", loadUsers);
emptyRetryBtn.addEventListener("click", loadUsers);
scenarioSelect.addEventListener("change", loadUsers);
searchInput.addEventListener("input", updateView);
clearBtn.addEventListener("click", clearSearch);

loadUsers(); // load when the page opens
