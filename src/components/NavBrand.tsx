import Link from "next/link";
import Image from "next/image";

export function NavBrand({ subtitle }: { subtitle?: string }) {
  return (
    <Link aria-label="LLM Council Starter home" className="nav-brand" href="/">
      <Image alt="" height={44} priority src="/static/logo.svg" width={44} />
      <span>
        <strong>LLM Council Starter</strong>
        {subtitle ? <small>{subtitle}</small> : null}
      </span>
    </Link>
  );
}
