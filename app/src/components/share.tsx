"use client";
import { Copy, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
export function CopyMessage({ service }: { service?: string }) {
  const message = service
    ? `Olá, Tarotify! Gostaria de saber mais sobre a leitura ${service} e consultar a disponibilidade.`
    : "Olá, Tarotify! Gostaria de conhecer as leituras e encontrar uma consulta para o meu momento.";
  return (
    <Button
      variant="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(message);
          toast.success(
            "Mensagem copiada! Cole na conversa por e-mail ou redes sociais.",
          );
        } catch {
          toast.error(
            "Não foi possível copiar. Você pode escrever sua mensagem por e-mail ou redes sociais.",
          );
        }
      }}
    >
      <Copy size={17} /> Copiar mensagem
    </Button>
  );
}
export function ShareButton({ title, text }: { title: string; text: string }) {
  return (
    <Button
      variant="ghost"
      onClick={async () => {
        try {
          if (navigator.share) {
            await navigator.share({ title, text, url: window.location.href });
          } else {
            await navigator.clipboard.writeText(
              `${text}\n${window.location.href}`,
            );
            toast.success("Link e mensagem copiados!");
          }
        } catch (e) {
          if (!(e instanceof DOMException && e.name === "AbortError"))
            toast.error(
              "Não foi possível compartilhar. Copie o endereço da página.",
            );
        }
      }}
    >
      <Share2 size={16} /> Compartilhar
    </Button>
  );
}
