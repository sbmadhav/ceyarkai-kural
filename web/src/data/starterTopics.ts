export interface StarterTopic {
  id: string;
  coverKural: number;
  kurals: number[];
  titles: Record<string, string>;
  subtitles: Record<string, string>;
}

export const STARTER_TOPICS: StarterTopic[] = [
  {
    id: 'kind-words',
    coverKural: 95,
    kurals: [91, 92, 93, 95, 96, 98, 99, 100],
    titles: {
      'en-US': 'Kind Words & Smiles',
      'ta-IN': 'இனிய சொற்கள்',
      'mr-IN': 'गोड शब्द आणि हसू',
      'hi-IN': 'मीठे बोल और मुस्कान',
    },
    subtitles: {
      'en-US': 'How gentle words make friends',
      'ta-IN': 'அன்பான பேச்சு தரும் மகிழ்ச்சி',
      'mr-IN': 'प्रेमळ शब्दांची जादू',
      'hi-IN': 'प्यार से बोलने का जादू',
    },
  },
  {
    id: 'rain-nature',
    coverKural: 11,
    kurals: [1, 11, 12, 14, 15, 16, 17, 20],
    titles: {
      'en-US': 'Rain & Nature',
      'ta-IN': 'மழையும் இயற்கையும்',
      'mr-IN': 'पाऊस आणि निसर्ग',
      'hi-IN': 'बारिश और प्रकृति',
    },
    subtitles: {
      'en-US': 'Clouds, puddles, and growing plants',
      'ta-IN': 'மேகம், மழைத்துளி, பசுமை',
      'mr-IN': 'ढग, पावसाचे थेंब आणि झाडे',
      'hi-IN': 'बादल, बारिश की बूंदें और पेड़',
    },
  },
  {
    id: 'love-family',
    coverKural: 71,
    kurals: [64, 66, 69, 71, 72, 74, 79, 80],
    titles: {
      'en-US': 'Love & Family',
      'ta-IN': 'அன்பும் குடும்பமும்',
      'mr-IN': 'प्रेम आणि कुटुंब',
      'hi-IN': 'प्यार और परिवार',
    },
    subtitles: {
      'en-US': 'Hugs, siblings, and caring hearts',
      'ta-IN': 'பாசம், சிரிப்பு, அரவணைப்பு',
      'mr-IN': 'माया, भावंडं आणि आपलेपणा',
      'hi-IN': 'प्यार, भाई-बहन और देखभाल',
    },
  },
  {
    id: 'thank-you',
    coverKural: 102,
    kurals: [101, 102, 103, 104, 107, 108, 109],
    titles: {
      'en-US': 'Saying Thank You',
      'ta-IN': 'நன்றி சொல்லும் பழக்கம்',
      'mr-IN': 'आभार आणि धन्यवाद',
      'hi-IN': 'शुक्रिया कहना',
    },
    subtitles: {
      'en-US': 'Remembering every little help',
      'ta-IN': 'சின்ன உதவியையும் மறவாமை',
      'mr-IN': 'छोट्याशा मदतीची आठवण',
      'hi-IN': 'हर छोटी मदद को याद रखना',
    },
  },
  {
    id: 'honesty',
    coverKural: 291,
    kurals: [291, 292, 293, 294, 295, 298, 300],
    titles: {
      'en-US': 'Being Honest',
      'ta-IN': 'உண்மை பேசுதல்',
      'mr-IN': 'खरं बोलणं',
      'hi-IN': 'सच बोलना',
    },
    subtitles: {
      'en-US': 'Why telling the truth feels light',
      'ta-IN': 'உண்மை தரும் துணிச்சல்',
      'mr-IN': 'सत्याची ताकद',
      'hi-IN': 'सच बोलने की हिम्मत',
    },
  },
  {
    id: 'patience-calm',
    coverKural: 151,
    kurals: [151, 152, 158, 159, 301, 305, 306],
    titles: {
      'en-US': 'Patience & Calm',
      'ta-IN': 'பொறுமையும் அமைதியும்',
      'mr-IN': 'संयम आणि शांत मन',
      'hi-IN': 'धैर्य और शांत मन',
    },
    subtitles: {
      'en-US': 'Big breaths when feelings get big',
      'ta-IN': 'கோபத்தை வெல்லும் பொறுமை',
      'mr-IN': 'राग आल्यावर शांत कसे राहावे',
      'hi-IN': 'गुस्से पर जीत और सब्र',
    },
  },
  {
    id: 'gentle-sharing',
    coverKural: 241,
    kurals: [81, 82, 86, 241, 244, 314, 317, 320],
    titles: {
      'en-US': 'Sharing & Gentle Hearts',
      'ta-IN': 'பகிர்தலும் இரக்கமும்',
      'mr-IN': 'वाटून खाणं आणि दयाळूपणा',
      'hi-IN': 'बाँटना और दयालु दिल',
    },
    subtitles: {
      'en-US': 'Welcoming friends and being gentle',
      'ta-IN': 'விருந்தோம்பலும் உயிர்க்கருணையும்',
      'mr-IN': 'मित्रांना मदत आणि प्रेम',
      'hi-IN': 'दोस्तों से बाँटना और दया',
    },
  },
  {
    id: 'learning',
    coverKural: 391,
    kurals: [391, 392, 393, 396, 397, 398, 400],
    titles: {
      'en-US': 'Learning & Curiosity',
      'ta-IN': 'கல்வியும் ஆர்வமும்',
      'mr-IN': 'शिकण्याची मजा',
      'hi-IN': 'सीखना और जिज्ञासा',
    },
    subtitles: {
      'en-US': 'Asking questions and growing bright',
      'ta-IN': 'புதிதாகக் கற்கும் மகிழ்ச்சி',
      'mr-IN': 'नवे प्रश्न आणि नवे ज्ञान',
      'hi-IN': 'नए सवाल और सीखने की खुशी',
    },
  },
];

export const ALL_STARTER_KURALS: number[] = STARTER_TOPICS.flatMap((t) => t.kurals);

export function getTodaysStarterKural(): number {
  const dayIndex = Math.floor(Date.now() / 86_400_000);
  return ALL_STARTER_KURALS[dayIndex % ALL_STARTER_KURALS.length];
}

export function getTopicLabel(topic: StarterTopic, langCode: string): { title: string; subtitle: string } {
  return {
    title: topic.titles[langCode] || topic.titles['en-US'],
    subtitle: topic.subtitles[langCode] || topic.subtitles['en-US'],
  };
}

export function findTopicForKural(kuralNum: number): StarterTopic | null {
  return STARTER_TOPICS.find((t) => t.kurals.includes(kuralNum)) || null;
}

export function artUrlForKural(kuralNum: number): string {
  return `/r2/art/kural_${String(kuralNum).padStart(4, '0')}.webp`;
}

/**
 * Endless adjacent Kural navigation:
 * - Inside a Starter Topic: steps through the topic, then flows seamlessly into the next/prev Starter Topic.
 * - After the last Starter Topic (or outside Starter Topics): continues sequentially and wraps 1330 <-> 1.
 */
export function getAdjacentKuralNum(currentNum: number, delta: -1 | 1): number {
  const topicIdx = STARTER_TOPICS.findIndex((t) => t.kurals.includes(currentNum));
  if (topicIdx >= 0) {
    const topic = STARTER_TOPICS[topicIdx];
    const idx = topic.kurals.indexOf(currentNum);
    const nextIdx = idx + delta;
    if (nextIdx >= 0 && nextIdx < topic.kurals.length) {
      return topic.kurals[nextIdx];
    }
    if (delta === 1) {
      if (topicIdx + 1 < STARTER_TOPICS.length) {
        return STARTER_TOPICS[topicIdx + 1].kurals[0];
      }
      return currentNum >= 1330 ? 1 : currentNum + 1;
    }
    if (topicIdx - 1 >= 0) {
      const prevTopic = STARTER_TOPICS[topicIdx - 1];
      return prevTopic.kurals[prevTopic.kurals.length - 1];
    }
    return currentNum <= 1 ? 1330 : currentNum - 1;
  }

  if (delta === 1) {
    return currentNum >= 1330 ? 1 : currentNum + 1;
  }
  return currentNum <= 1 ? 1330 : currentNum - 1;
}
