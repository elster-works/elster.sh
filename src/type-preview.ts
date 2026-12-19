// Local type comparison. Leave the regular homepage untouched.
const url = new URL(location.href)
const faces = [
  ["industrial", "Industrial grotesk"],
  ["technical", "Technical serif"],
  ["geometric", "Orbit regular"],
  ["original", "Original italic"],
  ["orbit", "Orbit light"],
  ["wide", "Orbit wide"],
]
let index = faces.findIndex(([id]) => id === url.searchParams.get("type"))
if (import.meta.env.DEV && index >= 0) {
  await import("./type-preview.css")
  const picker = document.createElement("div")
  const button = document.createElement("button")
  picker.append(button)
  const title = document.querySelector("h1")!
  function slider(name: string, min: number, max: number, step: number) {
    const label = document.createElement("label")
    const caption = document.createElement("span")
    const input = document.createElement("input")
    Object.assign(input, { type: "range", min, max, step })
    label.append(caption, input)
    picker.append(label)
    input.oninput = () => {
      caption.textContent = name + " " + input.value
      update()
    }
    return input
  }
  const weight = slider("Weight", 200, 500, 1)
  const tracking = slider("Spacing", 0, 1.4, 0.01)

  function update() {
    title.style.setProperty("--title-weight", weight.value)
    title.style.setProperty("--tracking", tracking.value)
  }
  picker.id = "type-picker"
  button.title = "Next typeface (1–6 to select, H to hide controls)"
  document.body.append(picker)

  function show(next: number) {
    index = next
    const [id, label] = faces[index]
    document.documentElement.dataset.face = id
    button.textContent = `0${index + 1} / ${label}  →`
    const adjustable = id === "orbit" || id === "wide"
    for (const input of [weight, tracking]) {
      input.disabled = !adjustable
      input.parentElement!.hidden = !adjustable
    }
    title.style.removeProperty("--title-weight")
    title.style.removeProperty("--tracking")
    if (adjustable) {
      weight.value = getComputedStyle(title)
        .getPropertyValue("--title-weight")
        .trim()
      tracking.value =
        id === "wide"
          ? "1.32"
          : getComputedStyle(title).getPropertyValue("--tracking").trim()
      for (const input of [weight, tracking])
        input.dispatchEvent(new Event("input"))
    }
    url.searchParams.set("type", id)
    history.replaceState(null, "", url)
  }

  button.onclick = () => show((index + 1) % faces.length)
  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === "h") picker.hidden = !picker.hidden
    if (/^[1-6]$/.test(event.key)) show(Number(event.key) - 1)
  })
  show(index)
}
