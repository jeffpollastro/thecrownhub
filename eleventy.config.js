const { HtmlBasePlugin } = require("@11ty/eleventy");
const { eleventyImageTransformPlugin } = require("@11ty/eleventy-img");
const sports = require("./src/_data/sports.js");

// PATH_PREFIX is "/" once thecrownhub.org points here. While the site is only on
// <user>.github.io/<repo>/, the deploy workflow sets it to "/<repo>/".
const PREFIX = (process.env.PATH_PREFIX || "/").replace(/\/?$/, "/");
const isBuild = process.env.ELEVENTY_RUN_MODE === "build";

module.exports = function (eleventyConfig) {
  eleventyConfig.addPlugin(HtmlBasePlugin);

  // Every <img> in a page (story covers, photos inside stories) is resized and converted to WebP at build time.
  eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
    formats: ["webp", "auto"],
    widths: [480, 960, 1600],
    urlPath: "/assets/img/opt/",
    outputDir: "_site/assets/img/opt/",
    htmlOptions: { imgAttributes: { loading: "lazy", decoding: "async", sizes: "(max-width: 760px) 100vw, 760px" } },
    // Logos are SVG and stay as they are
    filenameFormat: (id, src, width, format) => {
      const base = require("node:path").basename(src).replace(/\.[^.]+$/, "");
      return `${base}-${width}w.${format}`;
    },
  });

  eleventyConfig.addPassthroughCopy({ "src/assets/css": "assets/css" });
  eleventyConfig.addPassthroughCopy({ "src/assets/js": "assets/js" });
  eleventyConfig.addPassthroughCopy({ "src/assets/logos": "assets/logos" });
  eleventyConfig.addPassthroughCopy({ "src/assets/img": "assets/img" });
  eleventyConfig.addPassthroughCopy({ "src/assets/uploads": "assets/uploads" });

  eleventyConfig.addGlobalData("base", PREFIX);
  eleventyConfig.addGlobalData("isBuild", isBuild);
  // The sport every page shows: the first live one in sports.js. Each sport will get its own pages
  // (/schools/<slug>/<sport>/) once a second sport goes live; until then this one fills the site.
  eleventyConfig.addGlobalData("sport", () => sports.find((s) => s.live));

  // Published stories only, newest first. Drafts show when previewing locally (npm start), never on the live site.
  eleventyConfig.addCollection("news", (api) =>
    api.getFilteredByGlob("src/news/*.md")
      .filter((p) => !(isBuild && p.data.draft))
      .sort((a, b) => b.date - a.date)
  );

  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  eleventyConfig.addFilter("longDate", (d) => { d = new Date(d); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; });
  eleventyConfig.addFilter("shortDate", (d) => { d = new Date(d); return `${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; });
  eleventyConfig.addFilter("isoDate", (d) => new Date(d).toISOString().slice(0, 10));
  eleventyConfig.addFilter("readMinutes", (html) => Math.max(1, Math.round(String(html || "").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length / 220)));
  eleventyConfig.addFilter("youtubeId", (u) => {
    const m = String(u || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/);
    return m ? m[1] : "";
  });
  // A YouTube link alone on its own line in a story becomes a video player at that spot.
  eleventyConfig.addFilter("embedVideos", (html) =>
    String(html || "").replace(/<p>\s*(?:<a [^>]*href="([^"]+)"[^>]*>[^<]*<\/a>|(https?:\/\/[^\s<]+))\s*<\/p>/g, (whole, href, bare) => {
      const u = (href || bare || "").replace(/&amp;/g, "&");
      if (!/youtu\.?be/.test(u)) return whole;
      const m = u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/);
      return m ? `<div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/${m[1]}" title="Video" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>` : whole;
    }));
  eleventyConfig.addFilter("head", (arr, n) => (arr || []).slice(0, n));
  eleventyConfig.addFilter("bySchool", (posts, id) => (posts || []).filter((p) => (p.data.school_tags || []).includes(id)));
  eleventyConfig.addFilter("schoolById", (schools, id) => schools.find((s) => s.id === id));
  // District XI class for one sport, e.g. "District XI 6A" or "District XI · Boys 6A · Girls 5A"
  eleventyConfig.addFilter("classLine", (s, sp) => {
    const c = s.cls[sp] || {}, n = sports.find((x) => x.id === sp), lab = (g) => (n.label && n.label[g]) || (g === "B" ? "Boys" : "Girls");
    const gs = Object.keys(c);
    if (!gs.length) return "District XI";
    return gs.length === 1 || new Set(Object.values(c)).size === 1 ? `District XI ${c[gs[0]]}` : `District XI · ${gs.map((g) => lab(g) + " " + c[g]).join(" · ")}`;
  });
  // "6A", or "6A/5A" when the boys and girls teams are in different classes
  eleventyConfig.addFilter("classShort", (c) => [...new Set(Object.values(c || {}))].join("/"));
  eleventyConfig.addFilter("absUrl", (path, siteUrl) => new URL(path, siteUrl).href);

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    markdownTemplateEngine: false, // story text is never run as a template
    htmlTemplateEngine: "njk",
    pathPrefix: PREFIX,
  };
};
