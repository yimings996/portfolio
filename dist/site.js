const menu = document.querySelector("#menu"),
  nav = document.querySelector("nav");
menu.hidden = false;
function setMenu(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.onclick = () => setMenu(!nav.classList.contains("open"));
document.addEventListener("click", (e) => {
  if (!menu.contains(e.target)) setMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});
const copy = document.querySelector("#copy"),
  notice = document.querySelector("#notice");
let timeout;
if (navigator.clipboard?.writeText) copy.hidden = false;
copy.onclick = async () => {
  const link = document.querySelector(".mail a");
  try {
    await navigator.clipboard.writeText(link.textContent);
    notice.textContent = "Copied";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(link);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    notice.textContent = "Email selected";
  }
  clearTimeout(timeout);
  timeout = setTimeout(() => (notice.textContent = ""), 2400);
};
