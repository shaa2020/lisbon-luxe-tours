// Runs in the admin panel's pages before their own code. A WebView lacks three things that browsers
// have (saving a generated file, clipboard writes, window.print), so these hand them to the app.
(function () {
  var app = window.TukTuk24App;
  if (!app || window.__tuktuk24) return;
  window.__tuktuk24 = true;

  function send(message) {
    app.postMessage(JSON.stringify(message));
  }

  // The panel revokes the blob address straight after the click, so remember the blob itself.
  var blobs = new Map();
  var create = URL.createObjectURL.bind(URL);
  URL.createObjectURL = function (object) {
    var url = create(object);
    if (object instanceof Blob) {
      blobs.set(url, object);
      if (blobs.size > 20) blobs.delete(blobs.keys().next().value);
    }
    return url;
  };

  function save(link) {
    var blob = blobs.get(link.href);
    if (!link.hasAttribute("download") || !blob) return false;
    var reader = new FileReader();
    reader.onload = function () {
      send({
        type: "save",
        name: link.download || "download",
        mime: blob.type,
        data: String(reader.result).split(",")[1] || "",
      });
    };
    reader.readAsDataURL(blob);
    return true;
  }

  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!save(this)) click.call(this);
  };
  document.addEventListener(
    "click",
    function (event) {
      var link = event.target instanceof Element && event.target.closest("a[download]");
      if (link && save(link)) event.preventDefault();
    },
    true,
  );

  if (navigator.clipboard) {
    navigator.clipboard.writeText = function (text) {
      send({ type: "copy", text: String(text) });
      return Promise.resolve();
    };
  }

  window.print = function () {
    send({ type: "print" });
  };
})();
