const shopItems = [
  {
    name: "Speed Reader's Elixir",
    description: "Boost your reading speed by 50 WPM for 1 hour",
    category: "boost",
    price: { gold: 5 },
    effects: { readingSpeedBoost: 50 },
    duration: 1,
    requiredLevel: 3
  },
  {
    name: "Focus Crystal",
    description: "Reduce focus decay by 50% for 2 hours",
    category: "boost",
    price: { silver: 30 },
    effects: { focusDecayReduction: 0.5 },
    duration: 2,
    requiredLevel: 5
  },
  {
    name: "Scholar's Theme - Midnight Blue",
    description: "Exclusive dark theme with blue accents",
    category: "theme",
    price: { gold: 20 },
    theme: {
      primaryColor: "#1e3a8a",
      secondaryColor: "#3b82f6",
      backgroundImage: "url('/themes/midnight-blue.jpg')"
    },
    requiredLevel: 10
  },
  {
    name: "Golden Avatar Frame",
    description: "Show off your wealth with this exclusive frame",
    category: "avatar",
    price: { gold: 50 },
    avatarUrl: "/frames/gold-frame.png",
    requiredLevel: 15
  },
  {
    name: "Double Coins Boost",
    description: "Earn 2x coins for 30 minutes",
    category: "boost",
    price: { silver: 45 },
    effects: { coinMultiplier: 2 },
    duration: 0.5,
    maxUses: 1,
    cooldown: 24
  },
  {
    name: "Comprehension Enhancer",
    description: "Permanently increase comprehension by 5%",
    category: "boost",
    price: { gold: 100 },
    effects: { comprehensionBoost: 5 },
    duration: 0, // permanent
    requiredLevel: 20,
    limited: true,
    limitedQuantity: 100
  },
  {
    name: "Mystery Book Pack",
    description: "Get a random premium book!",
    category: "book",
    price: { silver: 60 },
    effects: {},
    requiredLevel: 8
  }
];