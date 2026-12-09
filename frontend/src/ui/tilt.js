export function tilt(event) {
  if (
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    event.pointerType === "touch"
  )
    return;
  const el = event.currentTarget,
    r = el.getBoundingClientRect();
  el.style.setProperty(
    "--tilt-x",
    ((event.clientY - r.top) / r.height - 0.5) * -9 + "deg",
  );
  el.style.setProperty(
    "--tilt-y",
    ((event.clientX - r.left) / r.width - 0.5) * 10 + "deg",
  );
  el.style.setProperty(
    "--shine-x",
    ((event.clientX - r.left) / r.width) * 100 + "%",
  );
}
export function resetTilt(event) {
  event.currentTarget.style.setProperty("--tilt-x", "0deg");
  event.currentTarget.style.setProperty("--tilt-y", "0deg");
}
