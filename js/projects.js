window.PROJECT_ORDER = [
  'onboarding',
  'ask-ai',
  'customer-insights',
  'custom-stickers',
  'navigation',
  'automations',
  'design-systems',
];

window.PROJECTS = {
  onboarding: {
    // Shown in the project details panel.
    contribution: 'Led the design end to end: mapped the activation moments with product and research, designed the prompts and progressive disclosure, and ran the usability rounds that shaped the final flow.',
    title: 'Onboarding',
    company: 'Miro',
    year: '2026',
    status: 'In progress',
    headline: 'The First Five Minutes Decide Everything',
    team: 'Miro · Growth & Adoption',
    intro: 'First-run experiences that orient new users and set them up for success.',
    paragraphs: [
      'We mapped key activation moments, creating a first board, inviting a teammate, and discovering core tools, then designed lightweight prompts and progressive disclosure around them.',
      'We centred the work on helping people understand what Miro is for and how to get value from it in their first session, guiding them without overwhelming them.',
      'The approach prioritised momentum: fewer steps to a meaningful outcome, with clear off-ramps for users who wanted to explore on their own.',
    ],
    quote: 'I understood exactly what to do within the first minute.',
    quoteBy: 'Customer feedback',
  },
  'custom-stickers': {
    // Two shots for the next-project pill's thumbnails.
    nextShots: ['images/custom-stickers-hero.webp?v=2', 'images/custom-stickers-preview.webp?v=3'],
    // Shown in the project details panel.
    contribution: 'Owned the design from concept to ship: the prompt-to-sticker flow inside the stickers panel, the visual styles the model was tuned to, and the guardrails around generated content.',
    title: 'Custom Stickers',
    company: 'Miro',
    year: '2026',
    status: 'Shipped',
    headline: 'Custom Stickers\nUnblocking Personal\nExpression with Gen AI',
    headlineMuted: 'Unblocking Personal\nExpression with Gen AI',
    headlineIcon: { before: 'Stickers', src: 'images/miro-icon.png' },
    metaLine: 'Shipped',
    noSummary: true,
    team: 'Miro · Growth & Adoption',
    // The hero is footage laid over the landscape (custom-stickers/index.html).
    heroAspect: '1716 / 1044',
    // Hover preview on the home page, in a frame its own shape.
    previewImage: 'images/custom-stickers-preview.webp?v=3',
    previewAspect: '3286 / 2056',
    polaroids: [
      { src: 'images/sticker-photo-1.webp?v=2', r: -5, note: 'Canvas ’26, people made their own stickers, then walked off with them printed!' },
      { src: 'images/sticker-photo-2.webp?v=2', r: 4, note: 'The sticker booth. A queue all day long for AI-made versions of yourself :)' },
    ],
    intro: 'A text-to-sticker generative AI tool built into Miro’s stickers panel.',
    paragraphs: [
      'Miro’s library of emojis and static stickers was popular but finite. In retrospectives and design sprints, teams kept running out of ways to react to a specific idea, an inside joke, or anything too niche for a stock icon. Keeping the set stocked was our job, and it didn’t scale, every addition meant more design and production work for a library that could never cover everything.',
      'We built Custom Stickers, a text-to-sticker generator that sits inside the panel people already use. Type “taco wearing sunglasses” and you get transparent, on-brand options in seconds; the interface applies the outlines and styling behind the scenes, so a few words are enough to get a usable result. It turned into a genuine engagement driver, during live workshops it gamified the whole session, and teams started building their own visual shorthand as they went.',
    ],
    quote: 'What seems like a simple feature to us can be a profound tool for self-validation to someone else; great ideas always transcend their original purpose.',
    quoteBy: 'Customer feedback',
  },
  automations: {
    // Two shots for the next-project pill's thumbnails.
    nextShots: ['images/automations-hero.webp', 'images/automations-detail.webp'],
    // Shown in the project details panel.
    contribution: 'Designed the scheduling model and the recurring insight workflows: how a query becomes an automation, how results are delivered, and how teams stay on top of what has changed.',
    title: 'Automations',
    company: 'Miro',
    year: '2025',
    status: 'Shipped',
    headline: 'Designing Proactive\nInsights Automations',
    team: 'Miro · Insights',
    intro: 'Turning manual querying into scheduled insight workflows that come to you.',
    teamMembers: [
      { name: 'Richard Byrnes', photo: 'images/team-richard.webp', role: 'Lead designer' },
      { name: 'Kosta Bolgov', photo: 'images/team-kosta.webp', role: 'Product' },
      { name: 'Brittney Reyes', photo: 'images/team-brittney.jpg', role: 'Research' },
      { name: 'Cody Mathisen', photo: 'images/team-cody.webp', role: 'Engineer' },
      { name: 'Ophir Horowitz', photo: 'images/team-ophir.jpg', role: 'Engineer' },
    ],
    images: [
      'images/automations-hero.webp',
    ],
    heroAspect: '2842 / 1856',
    heroFit: 'contain',
    paragraphs: [
      'Product managers and researchers liked Insights but were tired of logging in every week to re-run the same handful of searches, feature requests from sales calls, complaints about the last release. Query fatigue set in, and it meant the product only worked on the weeks somebody remembered to visit it, which reduced monthly active usage.',
      'Automations turns those repeat searches into scheduled reports and delivers them wherever a team already works: Slack, email or in-product. We reduced setup to a three-step trigger, action and destination that takes about a minute, then spent our time with engineering on making the scheduling and delivery reliable. It saved researchers hours of manual reporting a month, and because the reports land in shared channels, people without accounts started seeing the value too, which increased Insights adoption overall.',
    ],
    quote: 'Automations help keep our entire team updated on what our customers are saying, straight in our Slack channels.',
    quoteBy: 'Customer feedback',
  },
  'ask-ai': {
    // Two shots for the next-project pill's thumbnails.
    nextShots: ['images/ask-ai-preview-loop.webp?v=10', 'images/ask-ai-ui-1.webp?v=4'],
    // Shown in the project details panel.
    contribution: 'Led design across the whole product: the conversational model, the cited-answer format, and the landing experience, prototyped and tested with research and product teams before and after launch.',
    // How long the work ran; shown as the Timeline in the details panel.
    duration: '1 month',
    title: 'Ask Insights',
    company: 'Miro',
    year: '2025',
    status: 'Shipped',
    headline: 'Ask Miro Insights\nInstant, Cited Answers from Customer Feedback',
    headlineMuted: 'Instant, Cited Answers from Customer Feedback',
    headlineIcon: { before: 'Miro', src: 'images/miro-icon.png' },
    // The title says Miro; the meta line above it needn't.
    metaCompany: false,
    metaLine: 'Shipped \u00b7 Lead Designer',
    team: 'Miro · Insights',
    intro: 'An AI chat companion that turns customer feedback into instant, cited answers.',
    // The title carries the summary now; none under it.
    noSummary: true,
    teamMembers: [
      { name: 'Richard Byrnes', photo: 'images/team-richard.webp', role: 'Lead designer' },
      { name: 'Kosta Bolgov', photo: 'images/team-kosta.webp', role: 'Product' },
      { name: 'Brittney Reyes', photo: 'images/team-brittney.jpg', role: 'Research' },
      { name: 'Cody Mathisen', photo: 'images/team-cody.webp', role: 'Engineer' },
      { name: 'Frank Lopez', photo: 'images/team-frank.jpg', role: 'Engineer' },
    ],
    // Hero is a looping video set in the page markup; hover preview needs a still.
    previewImage: 'images/ask-ai-preview-loop.webp?v=10',
    previewImageStill: 'images/ask-ai-preview-still.webp?v=1',
    previewAspect: '600 / 364',
    heroAspect: '1716 / 1044',
    paragraphs: [
      'Research and product teams had years of customer conversations on file: sales calls, support logs, interviews. There was no practical way to read them. Answering something as ordinary as “what are people saying about onboarding?” meant hours of searching and synthesising, so more often than not nobody asked.',
      'Ask Insights puts that question to the whole archive in plain English and answers it in seconds, with citations. Trust was the hard part, so every claim links back to the exact moment in the original call and you can read the sentence it came from. We suggest prompts based on your role, so the empty chat box feels less daunting, and follow-ups let you drill from a broad question down to a specific detail. Because people could check the sources, they believed the answers, and it became the tool teams opened before sprint planning.',
    ],
    quote: 'It’s amazing how quickly we can surface customer feedback that before took such mental effort to gather.',
    quoteBy: 'Product manager at Miro',
  },
  'customer-insights': {
    // Two shots for the next-project pill's thumbnails.
    nextShots: ['images/canvas-insights-hero.webp?v=3', 'images/canvas-insights-preview.webp?v=7'],
    // Shown in the project details panel.
    contribution: 'Designed the insight card system and how it lands on the canvas, working with engineering on what metadata could travel with each card and with research on how teams cite findings in workshops.',
    title: 'Canvas Insights',
    company: 'Miro',
    year: '2024',
    status: 'Shipped',
    headline: 'Bringing Rich Customer\nData to the Canvas',
    team: 'Miro · Insights',
    intro: 'Insight cards that bring feedback, usage and sentiment onto the canvas.',
    teamMembers: [
      { name: 'Richard Byrnes', photo: 'images/team-richard.webp', role: 'Lead designer' },
      { name: 'Wiz', photo: 'images/team-wiz.jpg', role: 'Product' },
      { name: 'Frank Lopez', photo: 'images/team-frank.jpg', role: 'Engineer' },
            { name: 'Brittney Reyes', photo: 'images/team-brittney.jpg', role: 'Research' },
      { name: 'Mor Sela', photo: 'images/team-mor.jpg', role: 'Engineer' },
    ],
    images: [
      'images/canvas-insights-hero.webp?v=3',
    ],
    // Hover preview on the home page, in a frame its own shape.
    previewImage: 'images/canvas-insights-preview.webp?v=7',
    previewAspect: '3286 / 2056',
    heroAspect: '2842 / 1856',
    heroFit: 'contain',
    paragraphs: [
      'Good customer insight tends to stay wherever the team collected it. Teams running workshops in Miro were copy-pasting findings across as plain sticky notes, which stripped out the quotes, metadata and context that made them worth citing in the first place, leaving a workshop full of claims nobody could trace back later.',
      'Insight cards bring the source of truth onto the canvas. They restructure themselves depending on where you drop them, compact inside a table, spanning a kanban column, opening out to the full customer quote when they stand alone, so they fit whatever structure a team already works in. Researchers can import and tag; everyone else can skim. Either way the card links back to the original feedback, so anyone can trace a workshop conclusion back to something a customer actually said.',
    ],
    quote: 'This helps us make decisions based on data we can trust, and gives stakeholders visibility into results without constant back and forth among teams.',
    quoteBy: 'Customer feedback',
  },
  navigation: {
    // Two shots for the next-project pill's thumbnails.
    nextShots: ['images/navigation-hero.webp?v=3', 'images/navigation-detail.webp'],
    // Shown in the project details panel.
    contribution: 'Led the information architecture and navigation redesign: audited every module, built the new structure with the accounting team, and prototyped it through several rounds of testing.',
    title: 'Navigation',
    company: 'Cashbook',
    year: '2024',
    status: 'Vision work',
    headline: 'Redesigning Core Navigation',
    team: 'Cashbook',
    intro: 'Scalable navigation and information architecture for Cashbook’s accounting platform.',
    teamMembers: [],
    images: [
      'images/navigation-hero.webp?v=3',
    ],
    heroAspect: '2842 / 1856',
    heroFit: 'contain',
    paragraphs: [
      'Cashbook’s interface was straining under its own growth. The navigation had no room left for new features, let alone whole new modules, and accountants were paying for it daily, moving between ledgers, reports and settings took more clicks than the work warranted.',
      'We rebuilt the information architecture, consolidating deeply nested menus into categories you can scan in one pass. The new framework treats modules as separate categories, so the team can switch a product on without disturbing the core, and it hands more of the screen back to dense financial tables.',
    ],
  },
  visualisations: {
    title: 'Visualisations',
    company: 'Cashbook',
    year: '2024',
    status: 'Vision work',
    headline: 'Building High-Volume\nAccounting Dashboards',
    headlineScramble: 'bers',
    team: 'Cashbook',
    intro: 'Visual dashboards that turn dense financial ledgers into at-a-glance insight.',
    teamMembers: [],
    images: [
      'images/visualisations-hero.webp?v=5',
    ],
    heroAspect: '2842 / 1856',
    heroFit: 'contain',
    paragraphs: [
      'Managers were making decisions from tables they couldn’t read quickly. Spotting a trend meant working it out by hand or waiting for month-end reports from their accountant, by which point the moment to act on it had usually passed.',
      'We designed dashboards that pull the few numbers that matter, cash runway, burn rate, outstanding invoices, to the top, as charts built for scanning rather than study. Research decided that list; nothing earned a place for being easy to plot. Each visual is a way in rather than a dead end: hover for detail, or click an odd-looking dip to land in the transactions behind it. A weekly chore became a check-in, and cash flow problems started surfacing while there was still time to do something about them.',
    ],
  },
  'developer-tools': {
    title: 'Developer Tools',
    company: 'SAP',
    year: '2023',
    status: 'Shipped',
    headline: 'Designing Native\nDeveloper Experiences',
    team: 'SAP · Fiori',
    intro: 'A VS Code extension that makes building SAP apps feel native to the IDE.',
    images: [
      'images/developer-tools-hero.webp?v=3',
    ],
    heroAspect: '2000 / 1422',
    heroFit: 'contain',
    paragraphs: [
      'SAP development had always happened inside heavy proprietary tooling, so bringing Fiori Tools to VS Code came with an adoption problem. Developers are protective of their workspace, and anything that reads as an enterprise bolt-on gets uninstalled, however good the underlying utilities are.',
      'The bar we set was that you shouldn’t be able to tell where Microsoft’s code ends and ours begins. We matched VS Code’s typography, iconography and density, and made every custom element respond to its theming, from default light and dark through to community favourites, so nothing came out unreadable when someone switched. Dense app-generation steps turned into sidebars, wizards and command-palette flows that suited keyboard-first habits.',
    ],
  },
  'design-systems': {
    // Two shots for the next-project pill's thumbnails.
    nextShots: ['images/sap-fiori-hero.webp?v=2', 'images/sap-fiori-hero.webp?v=2'],
    // Shown in the project details panel.
    contribution: 'Built and maintained the Figma system: the component library, the token structure that drives the themes, and the documentation engineers use to match mockups to code.',
    title: 'Design Systems',
    company: 'SAP',
    year: '2022',
    status: 'Shipped',
    headline: 'Scaling a Multi-Theme\nComponent Library',
    team: 'SAP · Fiori',
    intro: 'A 200+ component Figma system that dynamically supports 10+ VS Code themes.',
    images: [
      'images/sap-fiori-hero.webp?v=2',
    ],
    heroAspect: '2842 / 1856',
    heroFit: 'contain',
    paragraphs: [
      'As Fiori Tools grew, the design files struggled to follow. Designers were changing colour values in mockups by hand to check how a feature held up in light, dark and high-contrast themes, and engineers couldn’t find the token that matched the mockup a designer handed them.',
      'We rebuilt the Figma library as one source of truth: over 200 components documented from plain buttons up to code-generator wizards, on a variable structure that retints the lot across ten-plus VS Code themes in a click. We mapped the naming to production CSS and JSON with the front-end team, which took the guesswork out of handoff. Design once, flip a theme to check contrast, hand it over, QA cycles shortened and the team got its time back for harder problems.',
    ],
  },
};

// Core team credited on every project page (shown as pills under the quote).
const CORE_TEAM = [
  { name: 'Richard Byrnes', photo: 'images/team-richard.webp', role: 'Lead designer' },
  { name: 'Mehdi Ghaeini', photo: 'images/team-mehdi.jpg', role: 'Engineer' },
  { name: 'Ben Shih', photo: 'images/team-ben.jpg', role: 'Designer' },
  { name: 'Iuliia Dutchak', photo: 'images/team-iuliia.jpg', role: 'Engineer' },
  { name: 'Cyan Xiao', photo: 'images/team-cyan.jpg', role: 'Engineer' },
];

// SAP (Fiori) team, shared across the two SAP projects.
const SAP_TEAM = [
  { name: 'Richard Byrnes', photo: 'images/team-richard.webp', role: 'Lead designer' },
  { name: 'Goran Peuc', photo: 'images/team-goran.jpg', role: 'Designer' },
  { name: 'Colin Doherty', photo: 'images/team-colin.jpg', role: 'Designer' },
  { name: 'Christine McCarthy', photo: 'images/team-christine.webp', role: 'Designer' },
  { name: 'Aisling Noone', photo: 'images/team-aisling.jpg', role: 'Designer' },
];

window.PROJECTS['developer-tools'].teamMembers = SAP_TEAM;
window.PROJECTS['design-systems'].teamMembers = SAP_TEAM;

Object.values(window.PROJECTS).forEach((project) => {
  if (!project.teamMembers) project.teamMembers = CORE_TEAM;
});

// Company marks, shown on the home page's hover preview and in the project
// pages' top-left breadcrumb. Root-relative so they resolve from any page.
window.COMPANY_LOGOS = {
  Miro: '/images/miro-icon.png',
  Cashbook: '/images/cashbook-icon.png',
  SAP: '/images/sap-icon.png?v=2',
};
