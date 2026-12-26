function parseCookies(cookieString = "") {
  return cookieString.split(";").reduce((cookies, item) => {
    const [rawName, ...rawValue] = item.split("=");
    const name = rawName?.trim();

    if (name) {
      const value = rawValue.join("=").trim();
      cookies[name] = decodeURIComponent(value);
    }

    return cookies;
  }, {});
}

function saveUserCookie(user) {
  const cookieValue = encodeURIComponent(JSON.stringify(user));
  document.cookie = `user=${cookieValue}; max-age=${1 * 24 * 60 * 60}; path=/; SameSite=Lax`;
}

function getCurrentUser() {
  const { user } = parseCookies(document.cookie);

  if (!user) return null;
  return JSON.parse(user);
}

function currentUserId() {
  const { user } = parseCookies(document.cookie);

  if (!user) return null;

  const userObj = JSON.parse(user);
  return userObj.id;
}

function clearCookie(name) {
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
}

export {
  parseCookies,
  saveUserCookie,
  getCurrentUser,
  currentUserId,
  clearCookie,
};
