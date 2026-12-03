/**
 * Forms the url for the given image name
 * @param {string} name The name of the image to get the url for
 * @returns {string} The final url for the given image
 */
function formUrl(name) {
  if (name.indexOf("demo") >= 0) {
    return "img/" + name;
  }

  var raw = require("../assets/img/" + name);
  var imageContents = toArrayBuffer(raw);
  var blob = new Blob([imageContents], {
    type: name.indexOf(".png") >= 0 ? "image/png" : "image/svg+xml"
  });
  return URL.createObjectURL(blob);
}

function toArrayBuffer(str) {
  var buffer = new ArrayBuffer(str.length);
  var array = new Uint8Array(buffer);
  for (var i = 0; i < str.length; i++) {
    array[i] = str.charCodeAt(i);
  }
  return buffer;
}

var imageUrlMapping = {
  "caption.svg": formUrl("caption.svg"),
  "categories.svg": formUrl("categories.svg"),
  "check.svg": formUrl("check.svg"),
  "clear.svg": formUrl("clear.svg"),
  "close.svg": formUrl("close.svg"),
  "csv.svg": formUrl("csv.svg"),
  "delete.png": formUrl("delete.png"),

  /**
   * Demo images
   */
  "demo.png": formUrl("demo.png"),
  "demo_story.png": formUrl("demo_story.png"),

  "draw.png": formUrl("draw.png"),
  "expand.png": formUrl("expand.png"),
  "export.svg": formUrl("export.svg"),
  "facets.svg": formUrl("facets.svg"),
  "filter.svg": formUrl("filter.svg"),
  "gif.svg": formUrl("gif.svg"),
  "hide.svg": formUrl("hide.svg"),
  "highlight.svg": formUrl("highlight.svg"),
  "image.svg": formUrl("image.svg"),
  "json.svg": formUrl("json.svg"),
  "l-fac.png": formUrl("l-fac.png"),
  "l-seg.png": formUrl("l-seg.png"),
  "l-uni.png": formUrl("l-uni.png"),
  "min.png": formUrl("min.png"),
  "next.svg": formUrl("next.svg"),
  "open.svg": formUrl("open.svg"),
  "pin.png": formUrl("pin.png"),
  "play.svg": formUrl("play.svg"),
  "png.svg": formUrl("png.svg"),
  "prev.svg": formUrl("prev.svg"),
  "q.png": formUrl("q.png"),
  "r-arb.png": formUrl("r-arb.png"),
  "r-cal.png": formUrl("r-cal.png"),
  "r-grid.png": formUrl("r-grid.png"),
  "r-lin.png": formUrl("r-lin.png"),
  "r-rad.png": formUrl("r-rad.png"),
  "r-spi.png": formUrl("r-spi.png"),
  "record.svg": formUrl("record.svg"),
  "reset.png": formUrl("reset.png"),
  "resetBasic.png": formUrl("resetBasic.png"),
  "s-chron.png": formUrl("s-chron.png"),
  "s-intdur.png": formUrl("s-intdur.png"),
  "s-log.png": formUrl("s-log.png"),
  "s-rel.png": formUrl("s-rel.png"),
  "s-seq.png": formUrl("s-seq.png"),
  "segments.svg": formUrl("segments.svg"),
  "story.svg": formUrl("story.svg"),
  "svg.svg": formUrl("svg.svg"),
  "timeline.svg": formUrl("timeline.svg"),
  "vl.png": formUrl("vl.png")
};
module.exports = function (imageName) {
  return imageUrlMapping[imageName];
};
