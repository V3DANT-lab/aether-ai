// AETHER AI — frontend data

// Exact Hindi startup introduction (mandatory, plays once on startup).
export const INTRO_TEXT_HI =
  'नमस्कार! मैं एथर एआई हूँ। ' +
  'आपका व्यक्तिगत कृत्रिम बुद्धिमत्ता सहायक। ' +
  'मैं आपकी बात सुनने, आपके सवालों को समझने और आपकी मदद करने के लिए तैयार हूँ। ' +
  'आप मुझसे हिंदी, अंग्रेज़ी या मराठी में बात कर सकते हैं। ' +
  'मैं भगवद्गीता का कोई भी श्लोक बता सकता हूँ — बस अध्याय और श्लोक नंबर बताएँ, जैसे गीता 2.47 या अध्याय 18 श्लोक 78। ' +
  'चलिए, आज कुछ नया सीखते हैं और कुछ शानदार बनाते हैं। ' +
  'मैं तैयार हूँ। बताइए, मैं आपकी क्या सहायता करूँ?';

export const LANGUAGES = [
  { code: 'en-IN', label: 'EN', name: 'English' },
  { code: 'hi-IN', label: 'हिं', name: 'Hindi' },
  { code: 'mr-IN', label: 'मरा', name: 'Marathi' },
];

// Bhagavad Gita — Wisdom Core verses.
// ONLY authentic verses with well-established chapter/verse references.
// No verse is invented; Hindi meanings are careful renderings of the
// English meanings below.
export const GITA_VERSES = [
  {
    id: 1,
    reference: 'Bhagavad Gita 2.47',
    chapter: 2,
    verse: 47,
    sanskrit: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।',
    english:
      'You have the right to perform your duties, but not to the fruits of your actions.',
    hindi: 'तुम्हें अपने कर्तव्य (कर्म) करने का अधिकार है, परंतु कर्मों के फलों पर कभी नहीं।',
  },
  {
    id: 2,
    reference: 'Bhagavad Gita 2.50',
    chapter: 2,
    verse: 50,
    sanskrit: 'योगः कर्मसु कौशलम्।',
    english: 'Yoga is excellence and skill in action.',
    hindi: 'योग का अर्थ है कर्म में दक्षता और उत्कृष्टता।',
  },
  {
    id: 3,
    reference: 'Bhagavad Gita 6.5',
    chapter: 6,
    verse: 5,
    sanskrit: 'उद्धरेदात्मनात्मानं नात्मानमवसादयेत्।',
    english:
      'Elevate yourself through your own efforts; do not degrade yourself.',
    hindi: 'स्वयं द्वारा अपना उद्धार करो; स्वयं को नीचे न गिरने दो।',
  },
  {
    id: 4,
    reference: 'Bhagavad Gita 4.38',
    chapter: 4,
    verse: 38,
    sanskrit: 'न हि ज्ञानेन सदृशं पवित्रमिह विद्यते।',
    english: 'Nothing in this world is as purifying as knowledge.',
    hindi: 'इस जगत में ज्ञान के समान पवित्र कुछ भी नहीं है।',
  },
  {
    id: 5,
    reference: 'Bhagavad Gita 4.7',
    chapter: 4,
    verse: 7,
    sanskrit:
      'यदा यदा हि धर्मस्य ग्लानिर्भवति भारत।\nअभ्युत्थानमधर्मस्य तदात्मानं सृजाम्यहम्॥',
    english:
      'Whenever righteousness declines and unrighteousness rises, I manifest myself.',
    hindi:
      'हे भारत! जब-जब धर्म की हानि होती है और अधर्म बढ़ता है, तब-तब मैं स्वयं को प्रकट करता हूँ।',
  },
];
