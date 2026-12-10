"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="container error-state">
      <h1>
        Vamos tentar <em>novamente?</em>
      </h1>
      <p>Não foi possível carregar esta página agora.</p>
      <Button onClick={reset}>Tentar novamente</Button>
      <Button asChild variant="outline">
        <Link href="/">Voltar ao início</Link>
      </Button>
    </div>
  );
}
