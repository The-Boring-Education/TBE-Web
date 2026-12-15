import { DSA_VISUALIZER_META, TOPIC_LABELS } from "@tbe/constants";
import { encodeDsaQuestionTitleForUrl, encodeDsaTopicForUrl } from "@tbe/utils";

import {
  getSearchableDsaQuestionsFromDB,
  type SearchableDsaQuestion,
} from "@/lib/database";

import { compactStrings } from "../text";
import type { IndexedSearchEntry, SearchSource } from "../types";

const toTitleCase = (value?: string) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : "";

/**
 * DSA questions are not badged Premium: DSA Yatra's freemium lock depends on
 * the topic list and the learner's plan, so it is shown at the destination.
 */
export const toDsaQuestionEntries = (
  question: SearchableDsaQuestion,
): IndexedSearchEntry[] => {
  const topic = question.topics[0];
  if (!topic) return [];
  const topicLabels = question.topics.map((key) => TOPIC_LABELS[key] ?? key);

  return [
    {
      id: `dsa-question:${question.id}`,
      kind: "dsa-question",
      title: question.title,
      subtitle: compactStrings([
        topicLabels[0],
        toTitleCase(question.difficulty),
      ]).join(" · "),
      app: "dsayatra",
      path: `/sheets?topic=${encodeURIComponent(encodeDsaTopicForUrl(topic))}&question=${encodeURIComponent(encodeDsaQuestionTitleForUrl(question.title))}`,
      isPremium: false,
      keywords: compactStrings([
        ...topicLabels,
        question.difficulty,
        ...question.companyTypes,
      ]),
    },
  ];
};

const toVisualizerEntries = (): IndexedSearchEntry[] =>
  Object.entries(DSA_VISUALIZER_META).map(([slug, visualizer]) => ({
    id: `dsa-visualizer:${slug}`,
    kind: "dsa-visualizer",
    title: visualizer.title,
    subtitle: visualizer.description,
    description: visualizer.description,
    app: "dsayatra",
    path: `/visualizers/${encodeURIComponent(slug)}`,
    isPremium: false,
    keywords: compactStrings([
      TOPIC_LABELS[visualizer.topic] ?? visualizer.topic,
      "visualizer",
      "visualization",
      "animation",
    ]),
  }));

export const dsaQuestionsSource: SearchSource = {
  name: "dsa-questions",
  load: async () => {
    const { data, error } = await getSearchableDsaQuestionsFromDB();
    if (error !== undefined || !data) {
      throw new Error(error || "Searchable DSA questions unavailable");
    }
    return data.flatMap(toDsaQuestionEntries);
  },
};

export const dsaVisualizersSource: SearchSource = {
  name: "dsa-visualizers",
  load: async () => toVisualizerEntries(),
};
