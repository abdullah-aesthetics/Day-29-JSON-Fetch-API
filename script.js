// The public API we will call (a GET request)
const API_URL = "https://jsonplaceholder.typicode.com/users";

// Page elements
const resultsEl = document.getElementById("results");
const loadingEl = document.getElementById("loading");
const errorEl = document.getElementById("error");
const countEl = document.getElementById("count");
const reloadBtn = document.getElementById("reload-btn");

// 1. Fetch the data from the API and convert it to JavaScript data
async function fetchUsers() {
  const response = await fetch(API_URL);

  // fetch() does not throw on 404/500, so we check this ourselves
  if (!response.ok) {
    throw new Error("The server answered with status " + response.status);
  }

  return await response.json(); // JSON text -> array of objects
}

// 2. Get the first letters of the name for the round avatar ("Leanne Graham" -> "LG")
function getInitials(name) {
  return name
    .split(" ")
    .filter(function (part) { return !part.endsWith("."); }) // skips titles like "Mrs."
    .slice(0, 2)
    .map(function (part) { return part[0].toUpperCase(); })
    .join("");
}

// 3. Add one label + value row to a details list
function addDetail(list, label, value) {
  const dt = document.createElement("dt");
  dt.textContent = label;
  const dd = document.createElement("dd");
  dd.textContent = value;
  list.append(dt, dd);
}

// 4. Build the card for ONE user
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

// 5. Show every user on the page
function renderUsers(users) {
  resultsEl.innerHTML = ""; // clear old results first
  users.forEach(function (user) {
    resultsEl.appendChild(createUserCard(user));
  });
  countEl.textContent = "Showing " + users.length + " users";
  countEl.hidden = false;
}

// 6. Put it all together: loading message -> fetch -> render (or show an error)
async function loadUsers() {
  loadingEl.hidden = false;
  errorEl.hidden = true;
  countEl.hidden = true;
  resultsEl.innerHTML = "";
  reloadBtn.disabled = true;

  try {
    const users = await fetchUsers();
    renderUsers(users);
  } catch (error) {
    errorEl.textContent =
      "Could not load the data. Check your internet connection and try again. (" +
      error.message + ")";
    errorEl.hidden = false;
  } finally {
    loadingEl.hidden = true;
    reloadBtn.disabled = false;
  }
}

reloadBtn.addEventListener("click", loadUsers);
loadUsers(); // load automatically when the page opens
