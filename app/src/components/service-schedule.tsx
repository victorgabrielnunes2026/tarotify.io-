"use client";
import { useState } from "react";
import Link from "next/link";
import { AvailabilityPreview } from "./availability-preview";
import { PaymentOptions } from "./payments/payment-options";
import { CopyMessage } from "./share";
import { Button } from "./ui/button";

export function ServiceSchedule({
  id,
  name,
  slug,
}: {
  id: string;
  name: string;
  slug: string;
}) {
  const [slot, choose] = useState("");
  const query = slot ? "?" + new URLSearchParams({ horario: slot }) : "";
  return (
    <>
      <AvailabilityPreview
        name={name}
        service={id}
        selected={slot}
        choose={choose}
      />
      <PaymentOptions />
      <div className="detail-actions">
        <Button asChild>
          <Link prefetch={false} href={"/contratar/" + slug + query}>
            Contratar esta consulta
          </Link>
        </Button>
        <CopyMessage service={name} />
      </div>
    </>
  );
}
