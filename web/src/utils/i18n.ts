import uiStrings48 from './ui-strings-48l.json';
import reelStrings48 from './reel-strings-48l.json';

export interface ReelStrings {
  navFeed: string;
  navExplore: string;
  navCreate: string;
  navListen: string;
  navSaved: string;
  liveBadge: string;
  forYou: string;
  allChapters: string;
  more: string;
  showLess: string;
  like: string;
  share: string;
  playing: string;
  paused: string;
  dayTheme: string;
  nightLabel: string;
  synced: string;
  storyLabel: string;
  meaningInLang: string;
  howToSay: string;
  hidePronunciation: string;
  tapWordHint: string;
  ended: string;
  speed: string;
  save: string;
  savedOffline: string;
  offlineReady: string;
  noSavedYet: string;
  sharePreview: string;
  voiceStoryteller: string;
  voiceKid: string;
  voiceMode: string;
  installApp: string;
  installTitle: string;
  installStep1Ios: string;
  installStep2Ios: string;
  installStepGeneric: string;
  swipeUpHint: string;
  topics: Record<string, string>;
}

export interface UiStrings {
  appName: string;
  brandShort: string;
  modeListen: string;
  modeRead: string;
  modeMake: string;
  library: string;
  grownUps: string;
  holdGrownUps: string;
  kuralsDone: string;
  begin: string;
  splashSub: string;
  splashPlinth: string;
  bookVirtue: string;
  bookWealth: string;
  bookLove: string;
  chapter: string;
  kural: string;
  story: string;
  meaning: string;
  whatItMeans: string;
  yourTurn: string;
  yourTurnPrompt: string;
  correctFeedback: string;
  wrongFeedback: string;
  makePoster: string;
  nextKural: string;
  prevKural: string;
  tapPartToJump: string;
  slow: string;
  playStory: string;
  pauseStory: string;
  readTogether: string;
  readTogetherHint: string;
  hearThisWord: string;
  lineOne: string;
  lineTwo: string;
  autoLoopNote: string;
  storyOf: string;
  storiesWithPictures: string;
  allBooks: string;
  searchPlaceholder: string;
  noChaptersMatch: string;
  hasPicture: string;
  hasNarration: string;
  chooseLanguage: string;
  close: string;
  shareLink: string;
  copyLink: string;
  copied: string;
  downloadPoster: string;
  posterSaved: string;
  installApp: string;
  nightTheme: string;
  resetProgress: string;
  makeHeading: string;
  stepThought: string;
  stepSticker: string;
  stepFace: string;
  faceCorner: string;
  faceBottom: string;
  recordMyCard: string;
  stopRecording: string;
  startOver: string;
  hideMyFace: string;
  showMyFace: string;
  backToCard: string;
  recordingChip: string;
  previewNote: string;
  deviceOnlyFooter: string;
  showGrownUpShare: string;
  cameraUnavailable: string;
  youLive: string;
}

const ALL_STRINGS = uiStrings48 as Record<string, UiStrings>;
const EN_FALLBACK = ALL_STRINGS['en-US'];

const ALL_REEL_STRINGS = reelStrings48 as Record<string, ReelStrings>;
const EN_REEL_FALLBACK = ALL_REEL_STRINGS['en-US'];

export function getUiStrings(bcp47: string): UiStrings {
  return ALL_STRINGS[bcp47] || EN_FALLBACK;
}

export function getReelStrings(bcp47: string): ReelStrings {
  return ALL_REEL_STRINGS[bcp47] || EN_REEL_FALLBACK;
}

export function formatNum(bcp47: string, value: number): string {
  try {
    return new Intl.NumberFormat(bcp47).format(value);
  } catch {
    return String(value);
  }
}

export function cleanDisplayTitle(raw: string): string {
  return raw
    .replace(/\s*\u2014\s*/g, ': ')
    .replace(/!+/g, '')
    .trim();
}

export function getCssToken(tokenName: string, fallback = ''): string {
  const val = getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
  return val || fallback;
}
