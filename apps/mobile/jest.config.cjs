module.exports = {
  preset: "jest-expo/ios",
  testMatch: ["**/tests/**/*.test.tsx"],
  // Shared pure files live above this independently installed app. Babel's
  // injected helpers must resolve from its own locked runtime, including on CI.
  modulePaths: ["<rootDir>/node_modules"],
  moduleNameMapper: {
    "^@/lib/(trainingDuoApi|trainingDuoTypes|trainingDuoRealtime|trainingDuoInvitationsApi)$": "<rootDir>/../../lib/$1",
    "^@/bots/(.*)$": "<rootDir>/../../bots/$1",
    "^@/lib/training/(.*)$": "<rootDir>/../../lib/training/$1",
    "^@/engine/(.*)$": "<rootDir>/../../engine/$1",
    "^@/lib/preferences/(.*)$": "<rootDir>/../../lib/preferences/$1",
    "^@/lib/solo/(.*)$": "<rootDir>/../../lib/solo/$1",
    "^@/lib/(trickPresentation|soloBotPacing|soloLastTrick|multiplayerTablePreferences|multiplayerTurnTimer|multiplayerPresence|roomTypes)$": "<rootDir>/../../lib/$1",
    "^@/lib/(rating|progression|rules)/(.*)$": "<rootDir>/../../lib/$1/$2",
    "^@/lib/(stats|multiplayerHistory|detailedPlayerStats|productGame|friendProfile|socialApi|socialInvitationContracts|socialContracts|profiles)$": "<rootDir>/../../lib/$1",
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  clearMocks: true,
};
