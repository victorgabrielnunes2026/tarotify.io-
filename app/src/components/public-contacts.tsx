"use client";
import { useEffect, useState } from "react";
import { Instagram } from "lucide-react";
import type { Contacts } from "@/lib/data";

export function PublicContacts({ initial }: { initial: Contacts }) {
  const [contacts, setContacts] = useState(initial);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/public-contacts", { signal: controller.signal })
      .then(async (response) => {
        if (response.ok) setContacts(await response.json());
      })
      .catch(() => {
        /* Keep the last public contacts on network failure. */
      });
    return () => controller.abort();
  }, []);
  return (
    <div className="footer-social">
      <h3>E-mail e redes sociais</h3>
      <a href={`mailto:${contacts.contact_email}`}>{contacts.contact_email}</a>
      {contacts.instagram_url && (
        <a
          href={contacts.instagram_url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Instagram size={19} />
          Redes sociais · @
          {
            new URL(contacts.instagram_url).pathname
              .split("/")
              .filter(Boolean)[0]
          }
        </a>
      )}
      {contacts.tiktok_url && (
        <a href={contacts.tiktok_url} target="_blank" rel="noopener noreferrer">
          Redes sociais · TikTok
        </a>
      )}
      {contacts.whatsapp && (
        <a
          href={`https://wa.me/${contacts.whatsapp}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          WhatsApp
        </a>
      )}
      <p>
        Reflexões e novos caminhos
        <br />
        também nas redes sociais.
      </p>
    </div>
  );
}
