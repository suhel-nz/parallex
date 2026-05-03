import Image from "next/image";
import type { Provider } from "@/lib/types";

export function ProviderMark({ provider }: { provider: Provider }) {
  const label = provider === "openai" ? "OpenAI" : provider === "anthropic" ? "Anthropic" : "Google";
  const src =
    provider === "anthropic"
      ? "/icons/anthropic-symbol.svg"
      : provider === "google"
        ? "/icons/google-symbol.svg"
        : null;

  return (
    <span aria-hidden="true" className={`provider-mark provider-${provider}`} title={label}>
      {provider === "openai" ? (
        <>
          <Image
            alt=""
            className="provider-mark-img provider-mark-img-openai-dark"
            src="/icons/openai-symbol-on-dark.svg"
            width={12}
            height={12}
          />
          <Image
            alt=""
            className="provider-mark-img provider-mark-img-openai-light"
            src="/icons/openai-symbol-on-light.svg"
            width={12}
            height={12}
          />
        </>
      ) : (
        <Image alt="" className={`provider-mark-img provider-mark-img-${provider}`} src={src!} width={12} height={12} />
      )}
    </span>
  );
}
