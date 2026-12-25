// tab switching logic

(function () {
  let showing = 0;

  const signInPanel = document.getElementById("panel-signin");
  const registerPanel = document.getElementById("panel-register");
  const switchButtons = document.querySelectorAll("#switch button");

  switchButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (button.getAttribute("value") === "0") {
        if (showing !== 0) {
          signInPanel.classList.remove("hidden");
          registerPanel.classList.add("hidden");
          switchButtons[0].classList.add("active");
          switchButtons[1].classList.remove("active");
          showing = 0;
        }
      } else {
        if (showing !== 1) {
          signInPanel.classList.add("hidden");
          registerPanel.classList.remove("hidden");
          switchButtons[0].classList.remove("active");
          switchButtons[1].classList.add("active");
          showing = 1;
        }
      }
    });
  });
})();
