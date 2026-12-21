function toWebUrl(url) {
  if (!url) return "/";

  const path = url.replace(/^\/\((customer|technician)\)/, "/$1");

  if (/^\/(?:(?:c|t|customer|technician)\/)?notifications(?:[/?#]|$)/.test(path)) {
    return "/notifications";
  }

  const message = path.match(
    /^\/(?:c|t|customer|technician)\/messages\/([^/?#]+)/,
  );
  if (message) return "/chats/m/" + message[1];

  const request = path.match(/^\/(?:t|technician)\/requests\/([^/?#]+)/);
  if (request) return "/t/service-requests/" + request[1];

  if (/^\/(?:t|technician)\/(?:\(tabs\)\/)?profile(?:[/?#]|$)/.test(path)) {
    return "/t/profile";
  }

  return path.replace(/^\/customer(?=\/|$)/, "/c").replace(/^\/technician(?=\/|$)/, "/t");
}

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }

  const { id, title = "Handigo", body = "", data = {} } = payload;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      // A visible tab shows its own toast, so skip the system notification.
      if (windows.some((client) => client.visibilityState === "visible")) return;

      await self.registration.showNotification(title, {
        body,
        tag: id, // same tag as the in-tab notification, so they collapse
        data: { url: toWebUrl(data.url) },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of windows) {
        await client.focus();
        if ("navigate" in client) await client.navigate(url);
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});