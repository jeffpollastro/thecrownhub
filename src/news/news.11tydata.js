// Settings shared by every story in this folder.
module.exports = {
  layout: "post.njk",
  section: "news",
  pageId: "story",
  author: "The Crown Hub",
  eleventyComputed: {
    // /news/<file name without the date>/
    permalink: (data) => {
      if (data.page.inputPath.endsWith("index.njk")) return data.permalink;
      if (process.env.ELEVENTY_RUN_MODE === "build" && data.draft) return false; // drafts never go live
      return `/news/${data.page.fileSlug.replace(/^\d{4}-\d{2}-\d{2}-/, "")}/`;
    },
  },
};
