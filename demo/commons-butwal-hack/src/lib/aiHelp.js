export const AI_HELP_CONTENT = {
  fallback: {
    en: "I can only help with these four topics. Please ask at your ward office.",
    ne: "म यी चार विषयमा मात्र सहयोग गर्न सक्छु। कृपया आफ्नो वडा कार्यालयमा सोध्नुहोस्।",
  },
  topics: {
    birth: {
      question: {
        en: "Birth registration (जन्म दर्ता)",
        ne: "जन्म दर्ता",
      },
      keywords: [
        "birth",
        "birth registration",
        "birth certificate",
        "register birth",
        "जन्म",
        "जन्म दर्ता",
        "जन्म प्रमाणपत्र",
      ],
      answer: {
        en: [
          "Where: your ward office. Register within 35 days of birth.",
          "Take: parents' citizenship; parents' marriage registration; hospital birth card if born in hospital; migration certificate if citizenship is from outside; school certificate if the person is studying.",
          "Take originals and photocopies. Requirements can change, so confirm with your ward office.",
        ].join("\n\n"),
        ne: [
          "कहाँ: आफ्नो वडा कार्यालयमा। जन्मेको ३५ दिनभित्र दर्ता गर्नुहोस्।",
          "लैजानुपर्ने: आमाबुबाको नागरिकता; आमाबुबाको विवाह दर्ता प्रमाणपत्र; अस्पतालमा जन्मिएको भए अस्पतालको जन्म कार्ड; नागरिकता बाहिरी ठाउँको भए बसाइँसराइ प्रमाणपत्र; पढ्दै गरेको भए विद्यालयको प्रमाणपत्र।",
          "सक्कल र फोटोकपी दुवै लैजानुहोस्। आवश्यकताहरू परिवर्तन हुन सक्छन्, त्यसैले वडा कार्यालयमा पुष्टि गर्नुहोस्।",
        ].join("\n\n"),
      },
    },
    citizenship: {
      question: {
        en: "Citizenship by descent, first time (नागरिकता), age 16+",
        ne: "वंशजको आधारमा पहिलोपटक नागरिकता (१६ वर्ष वा माथि)",
      },
      keywords: [
        "citizenship by descent",
        "first citizenship",
        "citizenship certificate",
        "citizenship",
        "नागरिकता",
        "वंशज",
      ],
      answer: {
        en: [
          "Step 1: get a recommendation (सिफारिस) from your ward office.",
          "Step 2: apply in person at District Administration Office, Rupandehi, Bhairahawa.",
          "Take: ward recommendation; father's or mother's citizenship; birth registration; school certificate showing date of birth; passport-size photos. A relative with citizenship may need to verify you. Married women also need marriage registration and husband's citizenship.",
          "Take originals and photocopies. Requirements can change, so confirm with your ward office.",
        ].join("\n\n"),
        ne: [
          "चरण १: आफ्नो वडा कार्यालयबाट सिफारिस लिनुहोस्।",
          "चरण २: जिल्ला प्रशासन कार्यालय, रुपन्देही, भैरहवामा आफैँ उपस्थित भएर आवेदन दिनुहोस्।",
          "लैजानुपर्ने: वडा सिफारिस; बुबा वा आमाको नागरिकता; जन्म दर्ता; जन्ममिति खुल्ने विद्यालयको प्रमाणपत्र; पासपोर्ट साइजका फोटो। नागरिकता भएको आफन्तले सनाखत गर्नुपर्ने हुन सक्छ। विवाहित महिलाले विवाह दर्ता र श्रीमान्को नागरिकता पनि लैजानुपर्छ।",
          "सक्कल र फोटोकपी दुवै लैजानुहोस्। आवश्यकताहरू परिवर्तन हुन सक्छन्, त्यसैले वडा कार्यालयमा पुष्टि गर्नुहोस्।",
        ].join("\n\n"),
      },
    },
    marriage: {
      question: {
        en: "Marriage registration (विवाह दर्ता)",
        ne: "विवाह दर्ता",
      },
      keywords: [
        "marriage registration",
        "marriage certificate",
        "register marriage",
        "marriage",
        "विवाह",
        "विवाह दर्ता",
        "विवाह प्रमाणपत्र",
        "बिहे दर्ता",
      ],
      answer: {
        en: [
          "Where: ward office.",
          "Take: husband's and wife's citizenship; wife's parent's citizenship; birth registration copy; migration certificate if citizenship is from outside the municipality.",
          "Take originals and photocopies. Requirements can change, so confirm with your ward office.",
        ].join("\n\n"),
        ne: [
          "कहाँ: वडा कार्यालयमा।",
          "लैजानुपर्ने: श्रीमान् र श्रीमतीको नागरिकता; श्रीमतीका अभिभावकको नागरिकता; जन्म दर्ताको प्रतिलिपि; नगरपालिका बाहिरको नागरिकता भए बसाइँसराइ प्रमाणपत्र।",
          "सक्कल र फोटोकपी दुवै लैजानुहोस्। आवश्यकताहरू परिवर्तन हुन सक्छन्, त्यसैले वडा कार्यालयमा पुष्टि गर्नुहोस्।",
        ].join("\n\n"),
      },
    },
    migration: {
      question: {
        en: "Migration (बसाइँ सराइ)",
        ne: "बसाइँ सराइ",
      },
      keywords: [
        "migration",
        "migration certificate",
        "move in",
        "move house",
        "बसाइँसराइ प्रमाणपत्र",
        "बसाइँ सराइ",
        "बसाई सराई",
        "बसाइँसराइ",
        "बसोबास सर्ने",
      ],
      answer: {
        en: [
          "Where: ward office.",
          "Take: citizenship of the people moving; original migration certificate from the old place if moving in from outside; land ownership certificate of the new place if in your or your family's name.",
          "Take originals and photocopies. Requirements can change, so confirm with your ward office.",
        ].join("\n\n"),
        ne: [
          "कहाँ: वडा कार्यालयमा।",
          "लैजानुपर्ने: बसाइँ सर्ने व्यक्तिहरूको नागरिकता; बाहिरबाट बसाइँ सरेर आउँदा पुरानो ठाउँको सक्कल बसाइँसराइ प्रमाणपत्र; नयाँ ठाउँको जग्गाधनी प्रमाणपुर्जा तपाईं वा तपाईंको परिवारको नाममा भए सो प्रमाणपुर्जा।",
          "सक्कल र फोटोकपी दुवै लैजानुहोस्। आवश्यकताहरू परिवर्तन हुन सक्छन्, त्यसैले वडा कार्यालयमा पुष्टि गर्नुहोस्।",
        ].join("\n\n"),
      },
    },
  },
};

export function findAIHelpTopic(message) {
  const normalizedMessage = message
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ");
  const matchedTopic = Object.entries(AI_HELP_CONTENT.topics).find(([, topic]) =>
    topic.keywords.some((keyword) =>
      normalizedMessage.includes(keyword.toLocaleLowerCase()),
    ),
  );

  return matchedTopic?.[0] ?? null;
}
