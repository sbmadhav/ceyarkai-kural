import React from 'react';
import { BookOpen, ChevronRight, Play, Sparkles } from 'lucide-react';
import {
  STARTER_TOPICS,
  artUrlForKural,
  getTodaysStarterKural,
  getTopicLabel,
} from '../data/starterTopics';
import { formatNum } from '../utils/i18n';

interface HomeViewProps {
  langCode: string;
  onOpenKural: (kuralNum: number, autoplay?: boolean) => void;
  onOpenLibrary: () => void;
}

const HOME_COPY: Record<
  string,
  {
    todaysBadge: string;
    heroTitle: string;
    heroSub: string;
    listenNow: string;
    topicsHeading: string;
    storiesCount: (n: number) => string;
    browseAll: string;
  }
> = {
  'en-US': {
    todaysBadge: "Today's Story",
    heroTitle: 'Tiny Tamil stories for big hearts',
    heroSub: 'Listen to a 30-second story, hear the Tamil couplet, and talk about it together.',
    listenNow: 'Play story',
    topicsHeading: 'Pick a topic to explore',
    storiesCount: (n) => `${n} stories`,
    browseAll: 'Browse all 133 chapters (1,330 Kurals)',
  },
  'ta-IN': {
    todaysBadge: 'இன்றைய கதை',
    heroTitle: 'குழந்தைகளுக்கான இனிய திருக்குறள் கதைகள்',
    heroSub: 'சின்னக் கதையைக் கேளுங்கள், திருக்குறளைப் பாருங்கள், குடும்பத்தோடு பேசி மகிழுங்கள்.',
    listenNow: 'கதை கேளுங்கள்',
    topicsHeading: 'பிடித்த தலைப்பைத் தேர்ந்தெடுங்கள்',
    storiesCount: (n) => `${n} கதைகள்`,
    browseAll: '133 அதிகாரங்களையும் பாருங்கள் (1,330 குறள்கள்)',
  },
  'mr-IN': {
    todaysBadge: 'आजची गोष्ट',
    heroTitle: 'लहान मुलांसाठी गोड तिरुक्कुरळ गोष्टी',
    heroSub: '३० सेकंदांची छान गोष्ट ऐका, तमिळ कुरळ वाचा आणि कुटुंबासोबत आनंद घ्या.',
    listenNow: 'गोष्ट ऐका',
    topicsHeading: 'आवडता विषय निवडा',
    storiesCount: (n) => `${n} गोष्टी`,
    browseAll: 'सर्व १३३ अध्याय पहा (१,३३० कुरळ)',
  },
  'hi-IN': {
    todaysBadge: 'आज की कहानी',
    heroTitle: 'बच्चों के लिए प्यारी तिरुक्कुरल कहानियाँ',
    heroSub: '30 सेकंड की मज़ेदार कहानी सुनें, तमिल कुरल पढ़ें और साथ में बात करें।',
    listenNow: 'कहानी सुनें',
    topicsHeading: 'अपना पसंदीदा विषय चुनें',
    storiesCount: (n) => `${n} कहानियाँ`,
    browseAll: 'सभी 133 अध्याय देखें (1,330 कुरल)',
  },
};

export const HomeView: React.FC<HomeViewProps> = ({
  langCode,
  onOpenKural,
  onOpenLibrary,
}) => {
  const copy = HOME_COPY[langCode] || HOME_COPY['en-US'];
  const todayKural = getTodaysStarterKural();

  return (
    <div className="w-full max-w-[1040px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-10">
      {/* Today's Featured Kural Hero */}
      <section className="kv-card kv-home-hero p-5 sm:p-8">
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 sm:gap-8 items-center">
          <button
            type="button"
            onClick={() => onOpenKural(todayKural, true)}
            className="group relative block w-full max-w-[260px] mx-auto aspect-[4/5] rounded-kv-card overflow-hidden border border-line bg-olai-deep cursor-pointer"
          >
            <img
              src={artUrlForKural(todayKural)}
              alt={`Kural ${todayKural}`}
              className="w-full h-full object-cover"
            />
            <span className="kv-home-play-badge" aria-hidden="true">
              <Play className="w-6 h-6 fill-current" />
            </span>
          </button>

          <div className="space-y-4 text-start">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-kv-bead bg-manjal-wash text-mai kv-text-caption font-semibold">
              <Sparkles className="w-4 h-4 text-kaavi" />
              <span>
                {copy.todaysBadge} · #{formatNum(langCode, todayKural)}
              </span>
            </div>

            <h1 className="kv-text-display-m sm:kv-text-display-l text-mai">
              {copy.heroTitle}
            </h1>

            <p className="kv-text-body-l text-mai-soft max-w-[48ch]">
              {copy.heroSub}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenKural(todayKural, true)}
                className="kv-btn kv-btn--primary"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>{copy.listenNow}</span>
              </button>
              <button
                type="button"
                onClick={onOpenLibrary}
                className="kv-btn"
              >
                <BookOpen className="w-4 h-4" />
                <span>{copy.browseAll}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 8 Kid-Friendly Topic Cards */}
      <section className="space-y-4">
        <h2 className="kv-text-title text-mai">{copy.topicsHeading}</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {STARTER_TOPICS.map((topic) => {
            const { title, subtitle } = getTopicLabel(topic, langCode);
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => onOpenKural(topic.coverKural, false)}
                className="kv-card kv-topic-card text-start p-3 flex flex-col gap-3 cursor-pointer"
              >
                <div className="w-full aspect-[4/3] rounded-kv-tile overflow-hidden bg-olai-deep border border-line">
                  <img
                    src={artUrlForKural(topic.coverKural)}
                    alt={title}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-1 px-1 pb-1">
                  <div className="kv-text-label text-mai">{title}</div>
                  <div className="kv-text-caption text-mai-soft">{subtitle}</div>
                  <div className="kv-text-caption text-kaavi font-semibold inline-flex items-center gap-1 pt-1">
                    <span>{copy.storiesCount(topic.kurals.length)}</span>
                    <ChevronRight className="w-3.5 h-3.5 kv-points" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
