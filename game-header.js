export const menuViews = { menuGame: "game", menuCreate: "create", menuZukan: "zukan", menuStore: "store" };

export function setActiveMenu(view) {
  for (const [id, name] of Object.entries(menuViews)) {
    const button = document.getElementById(id);
    button.classList.toggle("active", name === view);
    if (name === view) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
}

export function mountGameHeader(root, activeView) {
  const header = document.querySelector(".game-header");
  header.innerHTML = `
    <h1><img class="game-wordmark" width="620" height="299" alt="最強モンスター プログラミング"></h1>
    <span class="star-bank" id="starBank"><b>★</b> 0</span>
    <nav aria-label="メニュー">
      <button type="button" class="nav-btn" id="menuGame">ゲーム</button>
      <button type="button" class="nav-btn" id="menuCreate">つくる</button>
      <button type="button" class="nav-btn" id="menuZukan">ずかん</button>
      <button type="button" class="nav-btn" id="menuStore">ストア</button>
      <button type="button" class="settings-btn" id="settingsBtn" aria-label="せってい">設定</button>
    </nav>`;
  header.querySelector(".game-wordmark").src = root + "title-wordmark.webp";
  setActiveMenu(activeView);
}
