import Link from "next/link";
import formStyles from "@/components/form.module.css";
import styles from "../business.module.css";
import { setPublishedAction, setShowPhoneAction } from "./actions";
import card from "./public-page-card.module.css";

type Props = {
  business: {
    slug: string;
    phone: string | null;
    isPublished: boolean;
    showPhone: boolean;
  };
};

export function PublicPageCard({ business }: Props) {
  const { slug, phone, isPublished, showPhone } = business;
  const path = `/reservar/${slug}`;

  return (
    <section className={styles.card} aria-labelledby="pagina-publica">
      <div className={card.head}>
        <h2 id="pagina-publica">Tu página pública</h2>
        <strong className={card.state} data-published={isPublished}>
          {isPublished ? "Publicada" : "Borrador"}
        </strong>
      </div>
      <div className={card.body}>
        <p>
          {isPublished
            ? "Cualquiera con la dirección puede verla."
            : "Solo tú puedes verla. Publícala cuando esté lista."}
        </p>
        <p className={card.address}>
          {new URL(path, process.env.BETTER_AUTH_URL).href}
        </p>
        <p>
          <Link href={path} prefetch={false}>
            {isPublished ? "Abrir la página" : "Ver la vista previa"}
          </Link>
        </p>
        <form action={setPublishedAction.bind(null, slug, !isPublished)}>
          <button type="submit" className={formStyles.button}>
            {isPublished ? "Retirar la publicación" : "Publicar la página"}
          </button>
        </form>

        <div className={card.phone}>
          <h3>Teléfono</h3>
          <p>
            {showPhone
              ? phone
                ? `Se muestra en tu página: ${phone}`
                : "Se mostrará en tu página cuando guardes uno."
              : "No aparece en tu página."}
          </p>
          <form action={setShowPhoneAction.bind(null, slug, !showPhone)}>
            <button type="submit" className={card.secondary}>
              {showPhone ? "Ocultar mi teléfono" : "Mostrar mi teléfono"}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
