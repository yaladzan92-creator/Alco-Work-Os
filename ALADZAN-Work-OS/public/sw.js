self.addEventListener("fetch", (e) => {
  if (new URL(e.request.url).origin === location.origin)
    e.respondWith(fetch(e.request));
});
