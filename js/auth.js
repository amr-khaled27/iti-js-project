import { addUser, signIn } from "./storage.js";
import { saveUserCookie } from "./cookie.js";

// error management

const errorFieldIds = [
  "signin-email-error",
  "signin-code-error",
  "reg-name-error",
  "reg-email-error",
];

function displayErrors(errorList) {
  errorFieldIds.forEach((id) => {
    const field = document.getElementById(id);
    if (!field) return;
    field.textContent = "";
    field.classList.add("hidden");
  });

  const errors = Array.isArray(errorList)
    ? errorList
    : errorList
      ? [errorList]
      : [];

  errors.forEach((error) => {
    if (!error || !error.target) return;
    const field = document.getElementById(error.target);
    if (!field) return;
    field.textContent = error.text || "";
    field.classList.remove("hidden");
  });
}

function showBanner(text) {
  const banner = document.getElementById("auth-banner");
  document.getElementById("auth-banner-text").textContent = text;
  banner.classList.remove("hidden");
}

// tab switching logic

let showing = 0;

const signInPanel = document.getElementById("panel-signin");
const registerPanel = document.getElementById("panel-register");
const switchButtons = document.querySelectorAll("#switch button");

function activateSignInPanel() {
  if (showing !== 0) {
    signInPanel.classList.remove("hidden");
    registerPanel.classList.add("hidden");
    switchButtons[0].classList.add("active");
    switchButtons[1].classList.remove("active");
    switchButtons[0].setAttribute("aria-selected", "true");
    switchButtons[1].setAttribute("aria-selected", "false");
    document.getElementById("auth-banner").classList.add("hidden");
    displayErrors([]);
    showing = 0;
  }
}

function activateRegisterPanel() {
  if (showing !== 1) {
    signInPanel.classList.add("hidden");
    registerPanel.classList.remove("hidden");
    switchButtons[0].classList.remove("active");
    switchButtons[1].classList.add("active");
    switchButtons[0].setAttribute("aria-selected", "false");
    switchButtons[1].setAttribute("aria-selected", "true");
    document.getElementById("auth-banner").classList.add("hidden");
    displayErrors([]);
    showing = 1;
  }
}

switchButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (button.getAttribute("value") === "0") {
      activateSignInPanel();
    } else {
      activateRegisterPanel();
    }
  });
});

// register validation
(function () {
  const regForm = document.getElementById("register-form");

  function validateRegisterForm() {
    const nameText = document.getElementById("reg-name").value.trim();
    const emailText = document
      .getElementById("reg-email")
      .value.trim()
      .toLowerCase();
    const errorList = [];

    if (nameText.length === 0)
      errorList.push({
        target: "reg-name-error",
        text: "Your display name can's be empty",
      });
    if (emailText.length === 0)
      errorList.push({
        target: "reg-email-error",
        text: "Your email can't be empty",
      });
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailText))
      errorList.push({
        target: "reg-email-error",
        text: "Invalid email format",
      });

    if (errorList.length !== 0) throw errorList;
    else return { name: nameText, email: emailText };
  }

  regForm.onsubmit = async (e) => {
    e.preventDefault();

    try {
      const userData = validateRegisterForm();
      const res = addUser(userData);
      if (res.success) {
        displayErrors([]);
        activateSignInPanel();
        showBanner(
          `Account created for ${res.user.name}. Sign in with your practice code.`,
        );
      }
    } catch (error) {
      displayErrors(error);
    }
  };
})();

// login validation

(function () {
  const practiceCode = "TEST10";
  const signinForm = document.getElementById("signin-form");

  function validateSigninForm() {
    const emailText = document.getElementById("signin-email").value.trim();
    const practiceCodeText = document
      .getElementById("signin-code")
      .value.trim();
    const errorList = [];

    if (emailText.length === 0)
      errorList.push({
        target: "signin-email-error",
        text: "Your email can't be empty",
      });
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailText))
      errorList.push({
        target: "signin-email-error",
        text: "Invalid email format",
      });

    if (practiceCodeText.length === 0)
      errorList.push({
        target: "signin-code-error",
        text: "Practice code can't be empty",
      });
    else if (practiceCodeText !== practiceCode)
      errorList.push({
        target: "signin-code-error",
        text: "Practice code is wrong",
      });

    if (errorList.length !== 0) throw errorList;
    else return { email: emailText, practiceCode: practiceCodeText };
  }

  signinForm.onsubmit = async (e) => {
    e.preventDefault();

    try {
      const userData = validateSigninForm();
      const res = signIn({ email: userData.email });

      if (res.success) {
        displayErrors([]);
        saveUserCookie(res.currentUser);
        showBanner(
          `Signed in as ${res.currentUser.name} (${res.currentUser.role}).`,
        );
      }
    } catch (error) {
      displayErrors(error);
    }
  };
})();
