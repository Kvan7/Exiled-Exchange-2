// The AppImage runs through XWayland, so detect the desktop session
// independently of Electron's Ozone backend.
export function isWayland(): boolean {
  return (
    process.platform === "linux" &&
    (process.env.XDG_SESSION_TYPE === "wayland" ||
      Boolean(process.env.WAYLAND_DISPLAY))
  );
}
