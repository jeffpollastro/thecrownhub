// Old Weblium addresses, forwarded so links already shared on social media and in search results keep working.
// "to" starting with / stays on the Hub; full https:// addresses leave for crownroots.org.
const CR = "https://crownroots.org/";
module.exports = [
  // Athletics
  { from: "/athletics", to: "/schools/" },
  { from: "/high-schools-athletics", to: "/schools/" },
  { from: "/high-schools-athletics/east-stroudsburg-north-athletics", to: "/schools/east-stroudsburg-north/" },
  { from: "/high-schools-athletics/east-stroudsburg-south-athletics", to: "/schools/east-stroudsburg-south/" },
  { from: "/high-schools-athletics/pleasant-valley-athletics", to: "/schools/pleasant-valley/" },
  { from: "/high-schools-athletics/pme-cardinals-athletics", to: "/schools/pocono-mountain-east/" },
  { from: "/high-schools-athletics/pmw-panthers-athletics", to: "/schools/pocono-mountain-west/" },
  { from: "/high-schools-athletics/stroudsburg-athletics", to: "/schools/stroudsburg/" },
  { from: "/high-schools-athletics/notre-dame-athletics", to: "/schools/notre-dame/" },
  { from: "/single-player", to: "/schools/" },

  // Blog: the two basketball stories move to News; the rest of the old blog is retired from the Hub
  { from: "/blog", to: "/news/" },
  { from: "/blog/pocono-mountain-east-cardinals-basketball-senior-spotlight-and-new-leadership", to: "/news/pocono-mountain-east-cardinals-senior-spotlight-and-new-leadership/" },
  { from: "/blog/pocono-mountain-west-panthers-basketball-coach-rich-williams-and-senior-spotlight", to: "/news/pocono-mountain-west-panthers-coach-rich-williams-and-senior-spotlight/" },
  { from: "/blog/the-crown-hub-is-here", to: "/about/" },
  { from: "/blog/flight-program-takes-off", to: CR },
  { from: "/blog/the-gap-nobody-told-you-about", to: CR },
  { from: "/blog/the-question-a-harvard-professor-couldnt-answer-right-away", to: CR },

  // Programs and college access now live on crownroots.org
  { from: "/competitive", to: CR },
  { from: "/competitive/united", to: CR },
  { from: "/competitive/flight", to: CR },
  { from: "/competitive/crown-44", to: CR },
  { from: "/competitive/pocono_crown_league", to: CR },
  { from: "/travel", to: CR },
  { from: "/skill-clinics", to: CR },
  { from: "/academics", to: CR },
  { from: "/student-resources", to: CR },
  { from: "/student-resources/east-stroudsburg-north-academics", to: CR },
  { from: "/student-resources/east-stroudsburg-south-academics", to: CR },
  { from: "/student-resources/pleasant-valley-academics", to: CR },
  { from: "/student-resources/pme-cardinals-academics", to: CR },
  { from: "/student-resources/pmw-panthers-academics", to: CR },
  { from: "/student-resources/stroudsburg-academics", to: CR },
  { from: "/college-prep", to: CR },
  { from: "/social-hub", to: CR },
  { from: "/diversity-culture", to: CR },
  { from: "/contacts", to: "/about/" },

  // Retired pages
  { from: "/blog/1", to: "/news/" },
  { from: "/manga", to: "/" },
  // The old Crown Store. Merch may come back later; until then the store pages go home.
  { from: "/shop", to: "/" },
  { from: "/shop/cat/clothes", to: "/" },
  { from: "/shop/cat/accessories", to: "/" },
  { from: "/shop-success", to: "/" },
  { from: "/shop-cancel", to: "/" },
];
