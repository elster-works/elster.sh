const tabs = [...document.querySelectorAll<HTMLButtonElement>("[role=tab]")]
const copy = document.querySelector<HTMLButtonElement>("#copy")!
const panel = (tab: Element) =>
  document.getElementById(tab.getAttribute("aria-controls")!)!

function select(chosen: HTMLButtonElement) {
  for (const tab of tabs) {
    const on = tab === chosen
    tab.ariaSelected = String(on)
    tab.tabIndex = on ? 0 : -1
    panel(tab).hidden = !on
  }
}
for (const [index, tab] of tabs.entries()) {
  tab.onclick = () => select(tab)
  tab.onkeydown = (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return
    const next = tabs[(index + 1) % tabs.length]
    select(next)
    next.focus()
  }
}
select(tabs[0])

let reset = 0
copy.onclick = async () => {
  const chosen = tabs.find((tab) => tab.ariaSelected === "true")!
  try {
    await navigator.clipboard.writeText(panel(chosen).textContent)
    copy.textContent = "Copied"
  } catch {
    // Without clipboard access, select the text so it can be copied by hand.
    getSelection()?.selectAllChildren(panel(chosen))
    copy.textContent = "Selected"
  }
  window.clearTimeout(reset)
  reset = window.setTimeout(() => (copy.textContent = "Copy"), 2000)
}
