// Shared words and the tab bar.
const en = {
  'common.cancel': 'Cancel',
  'common.close': 'Close',
  'common.retry': 'Retry',
  'common.done': 'Done',
  'common.delete': 'Delete',
  'common.somethingWrong': 'Something went wrong.',
  'tabs.translate': 'Translate',
  'tabs.history': 'History',
  'tabs.settings': 'Settings',
  'settings.appLanguage': 'App language',
  'settings.appLanguagePhone': 'Phone language',
  'settings.appLanguageHelp': 'The language of Mixora’s buttons and menus.',
} as const;

type Keys = keyof typeof en;

const hi: Partial<Record<Keys, string>> = {
  'common.cancel': 'रद्द करें',
  'common.close': 'बंद करें',
  'common.retry': 'फिर से कोशिश करें',
  'common.done': 'हो गया',
  'common.delete': 'हटाएं',
  'common.somethingWrong': 'कुछ गलत हो गया।',
  'tabs.translate': 'अनुवाद',
  'tabs.history': 'इतिहास',
  'tabs.settings': 'सेटिंग्स',
  'settings.appLanguage': 'ऐप की भाषा',
  'settings.appLanguagePhone': 'फ़ोन की भाषा',
  'settings.appLanguageHelp': 'Mixora के बटन और मेन्यू की भाषा।',
};

const te: Partial<Record<Keys, string>> = {
  'common.cancel': 'రద్దు చేయి',
  'common.close': 'మూసివేయి',
  'common.retry': 'మళ్ళీ ప్రయత్నించు',
  'common.done': 'పూర్తయింది',
  'common.delete': 'తొలగించు',
  'common.somethingWrong': 'ఏదో పొరపాటు జరిగింది.',
  'tabs.translate': 'అనువాదం',
  'tabs.history': 'చరిత్ర',
  'tabs.settings': 'సెట్టింగ్‌లు',
  'settings.appLanguage': 'యాప్ భాష',
  'settings.appLanguagePhone': 'ఫోన్ భాష',
  'settings.appLanguageHelp': 'Mixora బటన్‌లు, మెనూల భాష.',
};

export const common = { en, hi, te };
