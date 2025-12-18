// Simple, config-driven onboarding steps per role and page.

export const ROLE_CHECKLIST_ITEMS = {
  musician: [
    {
      key: "complete_profile",
      label: "Complete your musician profile",
      description: "Add your bio, genres, and a profile photo so venues and fans can recognize you.",
      targetPath: "/musician/profile",
    },
    {
      key: "add_demo_link",
      label: "Add your first demo link",
      description: "Connect Spotify, SoundCloud, or YouTube in Settings so venues can hear you.",
      targetPath: "/settings",
    },
    {
      key: "apply_three_gigs",
      label: "Apply to 3 gigs",
      description: "Browse gigs and send a few applications to get on more stages.",
      targetPath: "/search/gigs",
    },
    {
      key: "request_one_review",
      label: "Request 1 review",
      description: "Ask a venue or fan to leave a review after a show.",
      targetPath: "/profile/followers",
    },
  ],
  venue: [
    {
      key: "publish_first_gig",
      label: "Publish your first gig",
      description: "Create and publish a gig so musicians can start applying.",
      targetPath: "/gigform",
    },
    {
      key: "add_payout_method",
      label: "Add a payout method",
      description: "Connect your payout details so you can pay musicians and receive funds.",
      targetPath: "/settings",
    },
    {
      key: "save_favorite_musicians",
      label: "Save favorite musicians",
      description: "Follow or save musicians you like so you can rebook them quickly.",
      targetPath: "/search/musicians",
    },
  ],
  fan: [
    {
      key: "follow_three_artists",
      label: "Follow 3 artists",
      description: "Follow your favorite musicians to stay up to date on their gigs.",
      targetPath: "/search/musicians",
    },
    {
      key: "save_five_gigs",
      label: "Save 5 gigs",
      description: "Browse gigs and save the ones you don’t want to miss.",
      targetPath: "/search/gigs",
    },
    {
      key: "turn_on_city_alerts",
      label: "Turn on alerts in your city",
      description: "Enable notifications so you hear about new gigs near you.",
      targetPath: "/settings",
    },
  ],
};

export const PAGE_TOUR_STEPS = {
  home: [
    {
      key: "welcome",
      title: "Welcome to Koda",
      body: "This is your home base — see upcoming gigs near you and quick updates.",
    },
    {
      key: "next_gig",
      title: "Your next gig",
      body: "When you have upcoming shows, they’ll appear here for quick access.",
    },
    {
      key: "notifications",
      title: "Recent notifications",
      body: "Messages, gig updates, and reviews show up here so you never miss something important.",
    },
  ],
  marketplace: [
    {
      key: "browse_listings",
      title: "Discover the marketplace",
      body: "Browse gear, services, and collaborations from other people in the scene.",
    },
    {
      key: "filters",
      title: "Use powerful filters",
      body: "Narrow results by category, price, and more to find exactly what you need.",
    },
    {
      key: "create_listing",
      title: "Create your own listing",
      body: "Have something to offer? Post a listing and reach the Koda community.",
    },
  ],
  messages: [
    {
      key: "conversations",
      title: "Conversations sidebar",
      body: "All your conversations live here — pick one to jump back in.",
    },
    {
      key: "chat",
      title: "Chat view",
      body: "Coordinate details, negotiate, and keep gig logistics in one place.",
    },
  ],
};









