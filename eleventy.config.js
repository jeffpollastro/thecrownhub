const { HtmlBasePlugin } = require("@11ty/eleventy");
const { eleventyImageTransformPlugin } = require("@11ty/eleventy-img");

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
  eleventyConfig.addFilter("head", (arr, n) => (arr || []).slice(0, n));
  eleventyConfig.addFilter("bySchool", (posts, id) => (posts || []).filter((p) => (p.data.school_tags || []).includes(id)));
  eleventyConfig.addFilter("schoolById", (schools, id) => schools.find((s) => s.id === id));
  eleventyConfig.addFilter("classLine", (s) => s.cls.B === s.cls.G ? `District XI ${s.cls.B}` : `District XI · Boys ${s.cls.B} · Girls ${s.cls.G}`);
  eleventyConfig.addFilter("absUrl", (path, siteUrl) => new URL(path, siteUrl).href);

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    markdownTemplateEngine: false, // story text is never run as a template
    htmlTemplateEngine: "njk",
    pathPrefix: PREFIX,
  };
};
