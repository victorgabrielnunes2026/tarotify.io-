import Link from "next/link";

import { PaymentOptions } from "./payments/payment-options";
import { CopyMessage } from "./share";
import { Button } from "./ui/button";

export function ServiceActions({ name, slug }: { name: string; slug: string }) {
  return (
    <>
      <PaymentOptions />
      <div className="detail-actions">
        <Button asChild>
          <Link prefetch={false} href={"/contratar/" + slug}>
            Contratar esta consulta
          </Link>
        </Button>
        <CopyMessage service={name} />
      </div>
    </>
  );
}
