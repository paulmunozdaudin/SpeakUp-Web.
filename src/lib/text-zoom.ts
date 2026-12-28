/** How much the phone enlarges the text: Android applies its font size
 *  setting inside the app too (1.5 is 150 %); on the iPhone it is always 1.
 *  A screen that has to fit whole cancels it where its text must keep the
 *  size of the design. */
export function textZoom(): number {
  const probe = document.createElement("div");
  probe.textContent = "x";
  probe.style.cssText = "position:absolute;visibility:hidden;font-size:100px;line-height:1";
  document.body.appendChild(probe);
  const zoom = probe.offsetHeight / 100;
  probe.remove();
  return zoom > 0 ? zoom : 1;
}
