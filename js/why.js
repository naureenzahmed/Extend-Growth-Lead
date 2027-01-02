// The black "Why This Is Built" section under every page's title. Edit the wording here.
// The table of contents beside it is filled in by js/toc.js.

// Written to be read at a glance. goal is the one thing the page is for. Each point is what the page
// gives us, then the outcome it leads to, which is shown in bold after an arrow. Keep both to a few words.
const WHY = {
  // Home
  home: {
    label: 'Built on Top of:',
    goal: '<a href="https://x.com/bolau_/status/2120917378540138707" target="_blank" rel="noopener">Uatu Version 2, based on what’s publicly available on X</a>',
    note: 'Every page has a “Why This Is Built” section, explaining the thought process behind the page.',
  },

  // Sales Operations
  mission: {
    goal: 'Have a full picture view of pipeline, sales, and the stages of the deals.',
    points: [
      ['Understand the key metrics', 'We know where the pipeline stands'],
      ['A weekly review of the metrics, and how we stand compared to the year', 'We know if we are on track'],
      ['Understand what changed this week, and what each person in GTM is doing', 'We know who needs support'],
      ['Flag the deals that are stuck or have gone quiet', 'The right deals get a follow-up'],
      ['Understand better the deals that have new buying signals', 'We reach out while they are deciding'],
      ['See how much revenue is projected at each stage', 'We know what to expect'],
      ['Account Analytics, to the same standard as what is currently in Extend, plus filters and broad analytics', 'We understand it more granularly'],
      ['The percentage of deals that move from each stage to the next', 'We fix the biggest drop first'],
      ['The buying signals that lead to a first meeting', 'We know who is ready to buy'],
    ],
  },
  plg: {
    goal: 'Be able to address signups and potential customers as soon as they sign up.',
    points: [
      ['Answer any onboarding questions', 'Every signup gets off to a good start'],
      ['Track all the interactions with them', 'We keep the signup to customer ratio high'],
      ['Provide the best service at all times', 'They have a reason to stay with us'],
      ['Have all communications tracked', 'Everyone knows what was said, and when'],
      ['Version 2, built on version 1: more information on each company', 'We know who we are talking to'],
      ['More actions to take: call, email sequences, LinkedIn, and so on', 'We reach out without leaving the page'],
      ['More filters', 'We find the right signups faster'],
    ],
  },
  timing: {
    goal: 'Understand which accounts to reach out to right now, and where they are in the different stages.',
    points: [
      ['Most Recent Buying Signals: the accounts that changed very recently and need to be addressed', 'We reach out to them first'],
      ['Response Engine: the same timing engine as described in the article, with changes in usage, the people at each company using Extend, what they are creating, and how they interact with our tools', 'We know why to reach out, and when'],
      ['The sales, the targets, and the accounts we need to nurture', 'They convert better, and their interest in Extend grows'],
      ['A full picture view of the deals that need attention', 'We fix them before they go cold'],
    ],
  },
  company: {
    goal: 'Know everything about a company before we talk to them.',
    points: [
      ['Deals, people, and signals in one place', 'No searching through other tools'],
      ['Usage and billing next to the calls', 'We know when to reach out, and why'],
    ],
  },
  calculator: {
    goal: 'Have the exact quote ready within seconds.',
    points: [
      ['Answer pricing questions on a call, based on plans and needs', 'The customer gets an answer while we are still talking'],
      ['Generate one-pagers or pricing emails within seconds', 'The follow-up goes out right away'],
      ['Standardize pricing for all of our customers', 'Every customer is quoted the same way'],
      ['Answer common pricing questions with the chat, and compare plans for any questions', 'Every rep gives the same, correct answer'],
    ],
  },
  process: {
    goal: 'Have a benchmark for what a deal process should look like, so people can reference it.',
    points: [
      ['Where deals are stalling, for each person and the team overall', 'We know who needs help, and at which stage'],
      ['Our timelines, how far off we are from targets, and the number of deals', 'We see which stage to speed up first'],
      ['Who owns every stage of the deal, and each type of deal', 'Everyone knows what they are accountable for'],
      ['The process steps, from the quote to booking onboarding', 'Everyone knows what comes next'],
      ['SLAs by rep: how many of their companies have signals, if they are on time, and which responses or signals are still waiting', 'Each rep knows what to address'],
      ['The accounts that are late right now', 'They get an urgent response'],
      ['Buying Signal Benchmarks: what each signal means', 'We are all on the same page'],
      ['A log of tests and results', 'We keep what works and stop what does not'],
      ['How many accounts are at each stage, and how that changes', 'We see if interest is growing'],
      ['Who we are meeting, and what earned a qualified discovery meeting', 'Grow the top of funnel with what works with qualified leads'],
    ],
    note: 'Note: this is a reporting and analytics page.',
  },
  matrix: {
    goal: 'Get a full picture view of our market, and our progress in it.',
    points: [
      ['Where we are in reaching all of our potential ICP and customers, and where we are lagging', 'We know where to reach more'],
      ['The revenue we can generate from each sector', 'We put our time where it pays off most'],
      ['The engagement we are getting by industry, and where we are lagging', 'We use what works in each industry'],
      ['The information by stage of deal', 'We see where our deals are standing'],
    ],
    note: 'Note: the market is currently segmented by industry, to better understand the engineering teams in each market and each company. This is flexible to different segmentations.',
  },
  enrichment: {
    goal: 'Have a one-stop place for enrichment and sequencing.',
    points: [
      ['All of the work for reps and the GTM team in one place, next to the other analytics and the view on accounts', 'No switching between tools'],
      ['Easy enrollment, parsing, and enrichment', 'More outreach with less manual work'],
      ['How many messages and emails are being sent, over the week and over several weeks', 'Reps see if they are on pace'],
      ['Who has runs on', 'We know who is reaching out, and who needs support'],
      ['The companies that need attention', 'We fill in the gaps in the data'],
      ['Data quality, duplicates and bounced emails, by month and industry', 'Data we can trust'],
    ],
    note: 'Note: the enrichment is pulled from Clay. I highly recommend using Clay for this, as well as what is currently on HubSpot. This page brings both onto this platform.',
  },
  admin: {
    goal: 'Make sure the entire team is connected to the right accounts.',
    points: [
      ['All of our accounts in one place', 'Everyone has what they need to do their work'],
      ['A full picture view of our tech stack', 'We know which tools we have, and what each one is for'],
      ['Who has access to what', 'Access stays with the right people'],
    ],
    note: 'Note: this is simply an administrative page, to have it as part of the tool.',
  },

  // Marketing
  'marketing-calendar': {
    goal: 'See everything marketing has planned in one place.',
    points: [
      ['Posts, emails, webinars, launches, and events', 'Nothing lands on the same day by accident'],
      ['Extend socials, Kushal’s posts, employee content, and our blog side by side', 'Our accounts and our team back each other up'],
      ['An owner and a status on every item', 'We know who is doing what'],
      ['The months ahead', 'Sales knows what is coming'],
      ['Launches of new products, versions, and features', 'Everyone is ready on launch day'],
    ],
  },
  'marketing-performance': {
    goal: 'Know if marketing is bringing in enough customers and pipeline.',
    points: [
      ['Goals and the funnel, month over month', 'We see early if we are behind'],
      ['Visitors to signups, and signups to customers', 'We know where people drop off'],
      ['The same accounts and deals as Sales Operations', 'Marketing and sales look at one set of numbers'],
      ['How people heard about us', 'We put money where it works'],
      ['Marketing signals: what companies did before they became an MQL', 'We know what brings in leads'],
    ],
  },
  'marketing-online': {
    goal: 'Know which posts and pages bring companies to us, and turn them into meetings.',
    points: [
      ['Growth on X and LinkedIn', 'We see early if our posts are gaining or losing attention'],
      ['Interactions each week, by platform and type of post', 'We make more of what works'],
      ['How companies react to each product and feature launch', 'We know which launches to keep talking about'],
      ['How well each company fits our ICP', 'Sales starts with the best ones'],
      ['Visits to each section and page, and who stays over 10 seconds', 'We fix the pages people leave'],
      ['Sessions to watch in PostHog', 'We see where people get stuck'],
      ['The most engaged companies and high-intent views', 'Sales reaches the most interested first'],
      ['Marketing websites, which are Bo’s projects', 'They may be for her personal interest in creating, not a marketing play, so this section can be removed or adjusted'],
    ],
  },
  'marketing-ads': {
    goal: 'Spend on the ads that book meetings.',
    points: [
      ['Spend, clicks, and meetings for each campaign', 'We see what each meeting costs'],
      ['The platform and time period of each campaign', 'We know what is running on Google, LinkedIn, Meta, and X, and when'],
      ['Campaigns side by side', 'Budget moves to the best ones'],
      ['The industries and HubSpot list behind each campaign', 'We know exactly who each ad is for'],
      ['The companies that booked from an ad', 'We know who our ads attract'],
      ['Collaterals, with their messaging, location, and Figma link', 'Everyone finds the right design in one place'],
    ],
  },
  'marketing-events': {
    goal: 'Make every event worth the trip.',
    points: [
      ['Conferences', 'With our ICP and customer base, where we plan on attending, will be attending, or are exploring it'],
      ['External events', 'Held by others, where we are a host through a partnership or as a co-host'],
      ['Internal events', 'Hosted by us for our ideal customers, for recruiting, or for our users'],
      ['Spend, cost per potential customer, and ROI', 'We return to the events worth it'],
      ['Who each event is for, and a ranking of everyone who signed up', 'The right people get the seats'],
    ],
  },

  // Collateral Builder
  'collateral-pager': {
    goal: 'Send every customer a page that is about them.',
    points: [
      ['Filled in from their industry and use case', 'It takes minutes, not an afternoon'],
      ['A dated timeline for the demo, pilot, and go live', 'The customer knows what happens and when'],
      ['Who to contact and how we support them', 'They always know where to ask'],
      ['Nothing internal on the page', 'It is safe to send'],
    ],
  },
  'collateral-deck': {
    goal: 'Walk into every call with a deck made for that customer.',
    points: [
      ['Slides for their documents and use case', 'The call is about their problem'],
      ['The same prices as the calculator', 'The deck and the quote agree'],
      ['The same timeline and contact as the One Pager', 'The customer sees one set of dates and one person to ask'],
    ],
  },

  // Product Feedback
  'feedback-request': {
    goal: 'Know what a customer has asked for before we call.',
    points: [
      ['Requests on each customer’s account page', 'We walk into the call prepared'],
      ['How many companies want the same thing', 'We build what matters most'],
      ['Who is in charge, and when it ships and rolls out', 'We can tell the customer when to expect it'],
      ['How each company reached out, with a link', 'We can read what they asked for in their own words'],
    ],
  },
  'feedback-defect': {
    goal: 'Never be surprised by a bug the customer already told us about.',
    points: [
      ['Bug reports on each customer’s account page', 'We can say what is being done'],
      ['How many companies hit the same bug', 'We fix the worst ones first'],
      ['Who is in charge, and when it ships and rolls out', 'We can tell the customer when it will be fixed'],
      ['How each company reached out, with a link', 'We can read what happened in their own words'],
    ],
  },

  // Growth Operations
  'revenue-forecasting': {
    goal: 'Know where our revenue comes from and how to get more.',
    points: [
      ['Revenue over any period', 'A full picture of our growth'],
      ['The customers behind it', 'We know which accounts have space to grow and how fast they have grown, and we flag the accounts with slow growth for further investigation'],
      ['Analytics on what drives revenue', 'We go after more of it'],
    ],
  },
  'revenue-activity': {
    goal: 'Know which workspace goals bring in revenue, so we can target the right customers and partners, cover the gaps, and understand where our clients see the most value from our product.',
    points: [
      ['Correlations across every workspace', 'We target the companies with the right needs'],
      ['What our customers use us for, compared to prospects', 'We close gaps in our coverage'],
      ['Every workspace, one by one', 'We understand all the factors that allow us to bring the most value to each workspace'],
      ['Time and resources from setup to results', 'We reach scale faster, with leaner operations and better resource allocation to drive impact on our revenue'],
    ],
  },
  'revenue-users': {
    goal: 'Understand our users better, increase adoption within our clients, and improve our services for each user type.',
    points: [
      ['Users onboarded at each company', 'We spot account expansions and slow accounts to address the gaps'],
      ['Who uses our product the most', 'We know who finds the most value, allowing us to better drive adoption within our client base'],
      ['Analytics for each type of user', 'Better services'],
    ],
  },
  'revenue-bandwidth': {
    goal: 'Help everyone do their best work, adjusted to their role and responsibilities.',
    points: [
      ['Obstacles flagged in someone’s process', 'We remove what slows them down'],
      ['Bandwidth adjusted to each person and role', 'Fair, personalized workloads'],
      ['Inefficiencies across the team', 'Everyone gets the support they need'],
      ['Routing and territories', 'Every lead has one owner, split fairly'],
      ['Quotas and pay', 'Everyone knows their target and what they earn for it'],
      ['A hiring plan based on the customers we want', 'We hire in time, before we need them'],
      ['GTM team activity: the sequences sent and the accounts reached', 'We do more of what works'],
    ],
  },
};

// base is the page's address, for pages that are not in the menu.
export function whyHtml(page, base = '') {
  const { goal, points = [], note, label = 'Why This Is Built:' } = WHY[page];
  return `
    <section class="why" aria-labelledby="why-title">
      <div class="why-text">
        <h2 id="why-title">${label}</h2>
        <p class="why-goal">${goal}</p>
        ${points.length ? `<ul class="why-points">${points.map(([what, outcome]) => `<li><span>${what}</span> <b>${outcome}</b></li>`).join('')}</ul>` : ''}
        ${note ? `<p class="why-note">${note}</p>` : ''}
      </div>
      <nav class="toc" ${base ? `data-base="${base}"` : ''} aria-labelledby="toc-title" hidden><h2 id="toc-title">Table of Contents</h2><ul></ul></nav>
    </section>`;
}
