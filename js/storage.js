import { getCurrentUser, clearCookie, currentUserId } from "./cookie.js";

function init() {
  const storedUsers = localStorage.getItem("Users");

  if (storedUsers === null) {
    localStorage.setItem(
      "Users",
      JSON.stringify([
        {
          id: crypto.randomUUID(),
          name: "admin",
          email: "admin@email.com",
          role: "admin",
        },
      ]),
    );
  }
  const user = getCurrentUser();

  console.log(user);

  const id = currentUserId();

  console.log(id);
}

function getAllUsers() {
  const storedUsers = localStorage.getItem("Users");
  return JSON.parse(storedUsers);
}

function addUser({ name, email }) {
  const users = getAllUsers();

  users.forEach((user) => {
    if (user.email === email)
      throw { target: "reg-email-error", text: "Email already exists" };
  });

  users.push({ id: crypto.randomUUID(), name, email, role: "user" });

  localStorage.setItem("Users", JSON.stringify(users));

  return { success: true, user: { name, email, role: "user" } };
}

function signIn({ email }) {
  const users = getAllUsers();
  let currentUser = null;

  users.forEach((user) => {
    if (user.email === email) {
      currentUser = user;
    }
  });

  if (currentUser) {
    return { success: true, currentUser };
  } else {
    throw { target: "signin-email-error", text: "User does not exist" };
  }
}

init();

export { getAllUsers, addUser, signIn };
