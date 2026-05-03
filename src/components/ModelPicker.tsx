"use client";

import { useMemo, useState } from "react";
import { modelCatalog } from "@/lib/model-catalog";
import type { Provider } from "@/lib/types";

const providerOptions: Provider[] = ["openai", "anthropic", "google"];

export function ModelPicker({
  fieldPrefix,
  provider,
  model,
}: {
  fieldPrefix: string;
  provider: Provider;
  model: string;
}) {
  const [selectedProvider, setSelectedProvider] = useState(provider);
  const models = modelCatalog[selectedProvider];
  const selectedModel = useMemo(() => {
    if (models.some((option) => option.id === model)) return model;
    return models[0]?.id ?? model;
  }, [model, models]);
  const [currentModel, setCurrentModel] = useState(selectedModel);
  const description = models.find((option) => option.id === currentModel)?.description;

  function changeProvider(nextProvider: Provider) {
    setSelectedProvider(nextProvider);
    setCurrentModel(modelCatalog[nextProvider][0]?.id ?? "");
  }

  return (
    <div className="stack">
      <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <label>
          Provider
          <select
            name={`${fieldPrefix}_provider`}
            value={selectedProvider}
            onChange={(event) => changeProvider(event.target.value as Provider)}
          >
            {providerOptions.map((option) => (
              <option value={option} key={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label>
          Model
          <select
            name={`${fieldPrefix}_model`}
            value={currentModel}
            onChange={(event) => setCurrentModel(event.target.value)}
          >
            {models.map((option) => (
              <option value={option.id} key={option.id}>
                {option.label} - {option.id}
              </option>
            ))}
          </select>
        </label>
      </div>
      {description ? <p>{description}</p> : null}
    </div>
  );
}
