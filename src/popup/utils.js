// src/popup/utils.js
export const getEnvironmentalStory = (grams, prompts) => {
  return [
    {
      label: "ATMOSPHERIC",
      value: `${(grams * 5).toFixed(1)}m`,
      desc: "of driving distance in a petrol car.",
      icon: "🚗"
    },
    {
      label: "HYDRO-STRESS",
      value: `${(prompts * 0.5).toFixed(1)}L`,
      desc: "of fresh water used to cool AI servers.",
      icon: "💧"
    },
    {
      label: "ENERGY",
      value: `${(grams / 0.03).toFixed(0)}`,
      desc: "standard Google searches worth of power.",
      icon: "⚡"
    },
    {
      label: "BIO-CAPACITY",
      value: `${(grams / 22).toFixed(2)}`,
      desc: "days of a mature tree's CO₂ absorption.",
      icon: "🌳"
    }
  ];
};

export const DAILY_LIMIT = 50; // 50g is the "Carbon Budget"