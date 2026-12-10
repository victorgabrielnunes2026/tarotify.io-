import Link from "next/link";
import { Button } from "./ui/button";
export function SetupNotice() {
  return (
    <div className="container content-page">
      <h1>
        Vamos <em>conversar?</em>
      </h1>
      <p className="lead">
        A contratação online está em configuração. Você pode conhecer os
        serviços e tirar suas dúvidas por e-mail ou redes sociais.
      </p>
      <div className="detail-actions">
        <Button asChild>
          <Link href="/contato">Falar com a Tarotify</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/consultas">Ver serviços</Link>
        </Button>
      </div>
    </div>
  );
}
