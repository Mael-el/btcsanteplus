import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Mail, Phone } from "lucide-react";

export const metadata: Metadata = {
  title: "Nous contacter — BTCsanté+",
  description: "Contactez l’équipe BTCsanté+ par téléphone ou par e-mail.",
};

export default function ContactPage() {
  return (
    <main className="contact-page">
      <div className="contact-container">
        <Link href="/" className="legal-back"><ArrowLeft size={17} />Retour à l’accueil</Link>
        <section className="contact-card" data-rise>
          <Image
            src="/images/btcsante-plus-mark.svg"
            alt=""
            width={72}
            height={72}
            priority
            className="contact-logo"
          />
          <strong className="contact-brand">BTCsanté+</strong>
          <span className="page-eyebrow">NOUS SOMMES À VOTRE ÉCOUTE</span>
          <h1>Contactez-nous</h1>
          <p className="contact-intro">Notre équipe est disponible pour répondre à vos questions sur BTCsanté+.</p>
          <div className="contact-methods">
            <a className="contact-method" href="tel:0161791967">
              <span className="contact-method-icon"><Phone size={21} /></span>
              <span><small>Téléphone</small><strong>01 61 79 19 67</strong></span>
            </a>
            <a className="contact-method" href="mailto:ismailagohoundje14@gmail.com">
              <span className="contact-method-icon"><Mail size={21} /></span>
              <span><small>E-mail</small><strong>ismailagohoundje14@gmail.com</strong></span>
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
